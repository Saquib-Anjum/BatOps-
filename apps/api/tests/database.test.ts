import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "@batops/database";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import request from "supertest";
import { expect, it } from "vitest";
import {
  observeDraft,
  publishApprovedDraft,
} from "../../worker/src/approved-draft.js";
import { consume } from "../../worker/src/queue.js";
import { discover } from "../../worker/src/scheduler.js";
import { createApp } from "../src/app.js";
import { createAuth } from "../src/auth.js";
import { parseEnv } from "../src/env.js";
import { migrateFixture } from "./migrate.js";

it("persists login, enforces ownership and recovers an interrupted fixture in PGlite", async () => {
  const pg = await PGlite.create();
  await migrateFixture(pg);
  const port = 55000 + Math.floor(Math.random() * 5000);
  const server = new PGLiteSocketServer({ db: pg, host: "127.0.0.1", port });
  await server.start();
  const env = parseEnv({
    NODE_ENV: "test",
    DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
    FRONTEND_URL: "http://localhost:5173",
    BETTER_AUTH_URL: "http://localhost:5000",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
  });
  // Serialize the fixture queries on PGlite’s single PostgreSQL session.
  const db = database(env.DATABASE_URL, 1);
  try {
    const instance = () =>
      createApp(
        env,
        createAuth(env, prismaAdapter(db, { provider: "postgresql" })),
        () => db.$queryRaw`SELECT 1`,
        db,
      );
    const browser = request.agent(instance());
    await browser.get("/api/ready").expect(200);
    const login = {
      email: "test@example.org",
      password: randomBytes(16).toString("hex"),
    };
    const signup = await browser
      .post("/api/auth/sign-up/email")
      .set("Origin", env.FRONTEND_URL)
      .send({ ...login, name: "Test" })
      .expect(200);
    const cookie = signup.get("Set-Cookie")?.[0]?.split(";")[0] ?? "";
    expect(signup.get("Set-Cookie")?.[0]).toMatch(/Max-Age=\d+/i);
    await db.session.updateMany({
      where: { userId: signup.body.user.id },
      data: { expiresAt: new Date(Date.now() + 3600000) },
    });
    const result = await request(instance())
      .get("/api/dashboard/overview")
      .set("Cookie", cookie)
      .expect(200);
    const renewed = result.get("Set-Cookie")?.[0] ?? "";
    expect(renewed).toContain(cookie);
    expect(renewed).toMatch(/HttpOnly/i);
    expect(renewed).toMatch(/Max-Age=\d+/i);
    expect(result.body.user.email).toEqual(login.email);
    const app = instance();
    const other = request.agent(app);
    const secondSignup = await other
      .post("/api/auth/sign-up/email")
      .set("Origin", env.FRONTEND_URL)
      .send({ ...login, email: "other@example.org", name: "Other" })
      .expect(200);
    await request(app).get("/api/activity/stream").expect(401);
    const repositories = "/api/repositories";
    const config = { owner: "Example", name: "Demo" };
    await browser
      .post(repositories)
      .send({ ...config, userId: "other" })
      .expect(400);
    await browser
      .post(repositories)
      .send({ ...config, testCommand: "anything" })
      .expect(400);
    const repo = (await browser.post(repositories).send(config).expect(201))
      .body;
    await browser.post(repositories).send(config).expect(409);
    await other
      .patch(`${repositories}/${repo.id}`)
      .send({ defaultBranch: "evil" })
      .expect(404);
    await other.delete(`${repositories}/${repo.id}`).expect(404);
    await other.get(`${repositories}/${repo.id}/ci`).expect(404);
    await browser
      .patch("/api/settings")
      .send({ defaultPatrolDuration: 120 })
      .expect(200);
    const data = { repositoryId: repo.id };
    await other.post("/api/patrols").send(data).expect(404);
    const run = (await browser.post("/api/patrols").send(data).expect(201))
      .body;
    expect(run.durationMinutes).toBe(120);
    const path = `/api/patrols/${run.id}`;
    await other.post(`${path}/start`).expect(404);
    await browser.post(`${path}/start`).expect(200);
    await browser.post(`${path}/start`).expect(409);
    await browser.post(`${path}/cancel`).expect(200);
    await browser.post(`${path}/start`).expect(409);
    expect((await other.get("/api/activity").expect(200)).body.items).toEqual(
      [],
    );
    const events = (await browser.get("/api/activity").expect(200)).body.items;
    expect(events.map((e: { eventType: string }) => e.eventType)).toEqual([
      "DRAFT",
      "QUEUED",
      "CANCELLED",
    ]);
    const server = app.listen(0, "127.0.0.1");
    try {
      if (!server.listening)
        await new Promise<void>((resolve) => server.once("listening", resolve));
      const address = server.address();
      if (!address || typeof address === "string") throw Error("No port");
      const otherStream = await fetch(
        `http://127.0.0.1:${address.port}/api/activity/stream?patrolId=${run.id}`,
        {
          headers: {
            cookie: secondSignup.get("Set-Cookie")?.[0]?.split(";")[0] ?? "",
            "Last-Event-ID": String(events[1].sequence),
          },
          signal: AbortSignal.timeout(5000),
        },
      );
      const first = await otherStream.body?.getReader().read();
      expect(new TextDecoder().decode(first?.value).trim()).toBe(": heartbeat");
      const stream = await fetch(
        `http://127.0.0.1:${address.port}/api/activity/stream`,
        {
          headers: { cookie, "Last-Event-ID": String(events[1].sequence) },
          signal: AbortSignal.timeout(5000),
        },
      );
      const chunk = await stream.body?.getReader().read();
      expect(new TextDecoder().decode(chunk?.value)).toContain("CANCELLED");
    } finally {
      server.closeAllConnections();
      server.close();
    }
    const report = await db.morningReport.create({
      data: {
        patrolId: run.id,
        userId: run.userId,
        content: "# Fixture",
        summary: "Fixture",
        incidentCount: 0,
        prCount: 0,
      },
    });
    const download = `/api/reports/${report.id}/export`;
    await other.get(download).expect(404);
    await browser.get(download).expect(200, "# Fixture");
    await browser
      .post("/api/auth/sign-out")
      .set("Origin", env.FRONTEND_URL)
      .send({})
      .expect(200);
    await browser.get("/api/dashboard/overview").expect(401);
    await browser
      .post("/api/auth/sign-in/email")
      .set("Origin", env.FRONTEND_URL)
      .send(login)
      .expect(200);
    await browser.get("/api/dashboard/overview").expect(200);

    // A new login must not restore access for the revoked session.
    for (const path of [
      "/api/dashboard/overview",
      download,
      "/api/activity/stream",
    ]) {
      await request(app).get(path).set("Cookie", cookie).expect(401);
    }

    const root = await mkdtemp(join(tmpdir(), "batops-worker-"));
    try {
      const fixture = (
        await browser.post("/api/patrols").send(data).expect(201)
      ).body;
      await browser.post(`/api/patrols/${fixture.id}/start`).expect(200);
      const tick = (repositoryId = repo.id) =>
        consume(db, repositoryId, root, new AbortController().signal);
      expect(await tick("different")).toBe(false);
      await db.repository.update({
        where: { id: repo.id },
        data: { sonarProjectKey: "demo" },
      });
      expect(
        await consume(db, repo.id, root, new AbortController().signal, {
          userId: "not-the-owner",
          repository: { id: 42, fullName: repo.fullName },
          project: "demo",
        }),
      ).toBe(false);
      await db.patrol.update({
        where: { id: fixture.id },
        data: { scheduledAt: new Date(Date.now() + 3600000) },
      });
      expect(await tick()).toBe(false);
      await db.patrol.update({
        where: { id: fixture.id },
        data: { scheduledAt: new Date(0) },
      });
      expect(await tick()).toBe(true);
      expect(await tick()).toBe(false);
      expect(
        await db.patrol.findUnique({ where: { id: fixture.id } }),
      ).toMatchObject({ status: "COMPLETED", leaseOwner: null });
      const interrupted = (
        await browser.post("/api/patrols").send(data).expect(201)
      ).body;
      const id = interrupted.id;
      await db.patrol.update({
        where: { id },
        data: {
          status: "INVESTIGATING",
          leaseOwner: "fixture-dead",
          leaseUntil: new Date(Date.now() + 60000),
          executions: { create: { id, status: "INVESTIGATING" } },
        },
      });
      expect(await tick()).toBe(false);
      // Kill after Omega's disk commit but before the dashboard transaction.
      const child = spawn(
        process.execPath,
        [
          "--import",
          "tsx",
          "--input-type=module",
          "-e",
          `
        import {runWorkflow} from "./apps/worker/src/omega.ts";
        await runWorkflow(process.argv[1],process.argv[2],async()=>{process.kill(process.pid,"SIGKILL")});
      `,
          root,
          id,
        ],
        { env: { PATH: process.env.PATH }, timeout: 20000, stdio: "inherit" },
      );
      expect(await once(child, "exit")).toEqual([null, "SIGKILL"]);
      await db.patrol.update({
        where: { id },
        data: { leaseUntil: new Date(0) },
      });
      expect(await tick()).toBe(true);
      expect(await tick()).toBe(false);
      const history = await readFile(join(root, id, "events.jsonl"), "utf8");
      expect(history.match(/"event":"started"/g)).toHaveLength(2);
      expect(history).toContain("recovered");
      const execution = await db.workflowExecution.findUniqueOrThrow({
        where: { id },
      });
      expect(execution).toMatchObject({ status: "COMPLETED", retryCount: 1 });
      const where = { workflowExecutionId: id };
      expect(await db.agentExecution.count({ where })).toBe(2);
      expect(
        await db.activityEvent.findMany({
          where: { ...where, eventType: "checkpoint.created" },
        }),
      ).toHaveLength(2);
      expect(await db.morningReport.count({ where: { patrolId: id } })).toBe(1);
      await other.get(`/api/executions/${id}`).expect(404);
      expect(
        (await browser.get(`/api/executions/${id}`).expect(200)).body
          .checkpoints,
      ).toHaveLength(3);
      const failed = (await browser.post("/api/patrols").send(data).expect(201))
        .body;
      await browser.post(`/api/patrols/${failed.id}/start`).expect(200);
      const owner = await db.repository.findUniqueOrThrow({
        where: { id: repo.id },
      });
      await consume(db, repo.id, root, new AbortController().signal, {
        userId: owner.userId,
        repository: { id: 42, fullName: owner.fullName },
        project: "demo",
        demo: {
          async prepare() {
            throw Error("private failure data");
          },
          async observe() {},
        },
      });
      const incidents = (
        await browser.get(`/api/incidents?patrolId=${failed.id}`).expect(200)
      ).body.items;
      expect(incidents).toHaveLength(1);
      const detail = `/api/incidents/${incidents[0].id}`;
      await other.get(detail).expect(404);
      const record = (await browser.get(detail).expect(200)).body;
      expect(record).toMatchObject({
        title: "[Demo] Review stopped during investigation",
        attempts: [],
        prs: [],
        executions: [{ status: "NEEDS_REVIEW" }],
      });
      const attempt = await db.repairAttempt.create({
        data: {
          incidentId: record.id,
          workflowExecutionId: failed.id,
          attemptNumber: 1,
          branchName: "fixture",
          changedFiles: ["example.ts"],
          testStatus: "FAILED",
          qualityGateStatus: "UNKNOWN",
          status: "NEEDS_REVIEW",
        },
      });
      expect(
        (await browser.get(detail).expect(200)).body.attempts,
      ).toMatchObject([{ testStatus: "FAILED", changedFiles: ["example.ts"] }]);

      const policyPath = `/api/repositories/${repo.id}/policy`;
      const policy = {
        policyVersion: 0,
        allowedCategories: ["CI"],
        allowDrafts: true,
        attemptLimit: 1,
        maxCostCents: null,
      };
      await other.put(policyPath).send(policy).expect(404);
      await browser
        .put(policyPath)
        .send({ ...policy, userId: owner.userId })
        .expect(400);
      await browser
        .put(policyPath)
        .send({ ...policy, allowedCategories: ["CI", "CI"] })
        .expect(400);
      await browser.put(policyPath).send(policy).expect(200);
      await browser.put(policyPath).send(policy).expect(409);
      expect(
        (await browser.post("/api/patrols").send(data).expect(201)).body
          .maxRepairAttempts,
      ).toBe(1);
      const baseSha = "a".repeat(40),
        candidateSha = "b".repeat(40);
      const publication = `/api/attempts/${attempt.id}/publication`;
      const binding = {
        baseSha,
        candidateSha,
        policyVersion: 1,
        action: "REQUEST",
      };
      await other.post(publication).send(binding).expect(404);
      await browser.post(publication).send(binding).expect(409);
      // Synthetic CI evidence for the decision API only. No remote side effects.
      await db.incident.update({
        where: { id: record.id },
        data: {
          source: "CI",
          sourceKey: baseSha,
          repairPlan: {
            patch: "private diff",
            run: `https://github.com/${repo.fullName}/actions/runs/17`,
          },
        },
      });
      await db.repairAttempt.update({
        where: { id: attempt.id },
        data: {
          baseSha,
          changedFiles: ["src/main.ts"],
          commitSha: candidateSha,
          branchName: `batops/run-${failed.id}`,
          qualityGateStatus: "UNVERIFIED",
          testStatus: "PASSED",
          checks: {
            create: [
              {
                phase: "BASELINE",
                revision: baseSha,
                passed: 1,
                total: 2,
                testsOk: false,
                buildOk: true,
                lintOk: true,
              },
              {
                phase: "CANDIDATE",
                revision: candidateSha,
                passed: 2,
                total: 2,
                testsOk: true,
                buildOk: true,
                lintOk: true,
              },
            ],
          },
        },
      });
      await browser.post(publication).send(binding).expect(201);
      await browser.post(publication).send(binding).expect(409);
      const approval = { ...binding, action: "APPROVE" };
      await other.post(publication).send(approval).expect(404);
      await browser
        .post(publication)
        .send({ ...approval, candidateSha: "c".repeat(40) })
        .expect(409);
      await db.repairAttempt.update({
        where: { id: attempt.id },
        data: { qualityGateStatus: "ERROR" },
      });
      await browser.post(publication).send(approval).expect(409);
      await db.repairAttempt.update({
        where: { id: attempt.id },
        data: { qualityGateStatus: "UNVERIFIED" },
      });
      const approved = (
        await browser.post(publication).send(approval).expect(200)
      ).body;
      expect(await db.remoteOperation.count()).toBe(0);
      const target = {
        intentId: approved.id,
        userId: owner.userId,
        repositoryId: repo.id,
        repository: { id: 42, fullName: repo.fullName },
      };
      let posts = 0,
        remoteTitle = "",
        visible = false;
      const remote = {
        defaultHead: async () => ({ branch: "main", sha: baseSha }),
        branchHead: async () => candidateSha,
        existingPullRequest: async () =>
          visible
            ? {
                number: 9,
                headSha: candidateSha,
                title: remoteTitle,
                state: "open" as const,
                draft: true,
              }
            : null,
        create: async (
          _id: string,
          _base: string,
          title: string,
          _body: string,
          authorize: () => Promise<void>,
        ) => {
          await authorize();
          posts++;
          remoteTitle = title;
          throw Error("Lost fixture response");
        },
      };
      await expect(
        publishApprovedDraft(db, { ...target, userId: "other" }, remote),
      ).rejects.toThrow();
      await expect(
        publishApprovedDraft(db, target, {
          ...remote,
          branchHead: async () => baseSha,
        }),
      ).rejects.toThrow();
      expect(posts).toBe(0);
      await expect(publishApprovedDraft(db, target, remote)).rejects.toThrow(
        "Lost fixture response",
      );
      await expect(publishApprovedDraft(db, target, remote)).rejects.toThrow(
        "Claim lost",
      );
      visible = true;
      await publishApprovedDraft(db, target, remote);
      await publishApprovedDraft(db, target, remote);
      await expect(
        observeDraft(db, target, async () => "PENDING"),
      ).resolves.toBe("PENDING");
      expect(posts).toBe(1);
      expect(
        await db.pullRequest.count({ where: { repairAttemptId: attempt.id } }),
      ).toBe(1);
      await browser.post(publication).send(approval).expect(409);
      await browser
        .put(policyPath)
        .send({ ...policy, allowDrafts: false, policyVersion: 1 })
        .expect(200);
      expect(
        (
          await db.publicationIntent.findUniqueOrThrow({
            where: { attemptId: attempt.id },
          })
        ).state,
      ).toBe("REVOKED");
      await expect(
        observeDraft(db, target, async () => "PASSED"),
      ).rejects.toThrow();
      await expect(publishApprovedDraft(db, target, remote)).rejects.toThrow();
      expect(posts).toBe(1);
      const saved = await db.morningReport.upsert({
        where: { patrolId: failed.id },
        create: {
          userId: owner.userId,
          patrolId: failed.id,
          summary: "Fixture",
          content: "Fixture",
          incidentCount: 1,
          prCount: 0,
        },
        update: {},
      });
      const briefing = `/api/reports/${saved.id}/briefing`;
      for (const suffix of ["", "?format=json", "?format=markdown"])
        await other.get(briefing + suffix).expect(404);
      await browser.get(`${briefing}?format=html`).expect(400);
      await db.activityEvent.createMany({
        data: Array.from({ length: 101 }, () => ({
          patrolId: failed.id,
          agentName: "Fixture",
          eventType: "fixture",
          message: "Test event",
          metadata: { private: "Hidden metadata" },
        })),
      });
      const evidence = (
        await browser.get(`${briefing}?format=json`).expect(200)
      ).body;
      expect(evidence.events.length).toBeGreaterThan(100);
      expect(evidence.events).toContainEqual(
        expect.objectContaining({ eventType: "publication.revoked" }),
      );
      expect(
        evidence.events.filter(
          (event: { eventType: string }) =>
            event.eventType === "publication.approved",
        ),
      ).toHaveLength(1);
      expect(evidence.incidents[0].attempts[0].checks).toMatchObject([
        { phase: "BASELINE", passed: 1 },
        { phase: "CANDIDATE", passed: 2 },
      ]);
      expect(JSON.stringify(evidence)).not.toMatch(
        /private diff|Hidden metadata|leaseOwner|private failure data/,
      );
      const md = await browser.get(`${briefing}?format=markdown`).expect(200);
      expect(md.text ?? md.body.toString()).toContain("tests 2/2");

      // Advance the scheduler with deterministic provider observations only.
      const scheduledRepo = (
        await browser
          .post(repositories)
          .send({ owner: "fixture", name: "schedule" })
          .expect(201)
      ).body;
      const schedules = "/api/schedules";
      const requestBody = {
        repositoryId: scheduledRepo.id,
        intervalMinutes: 5,
        timezone: "Asia/Kolkata",
        endsAt: new Date(Date.now() + 6 * 3600000).toISOString(),
        maxChecks: 72,
        maxRepairs: 2,
      };
      await other.post(schedules).send(requestBody).expect(404);
      await browser
        .post(schedules)
        .send({ ...requestBody, minuteOfDay: 12 })
        .expect(400);
      await browser
        .post(schedules)
        .send({ ...requestBody, timezone: "Bogus/Zone" })
        .expect(400);
      const scheduled = (
        await browser.post(schedules).send(requestBody).expect(201)
      ).body;
      await browser.post(schedules).send(requestBody).expect(409);
      const schedulePath = `${schedules}/${scheduled.id}`;
      await other.get(schedulePath).expect(404);
      await other.post(`${schedulePath}/cancel`).expect(404);
      const ciReview = {
        userId: owner.userId,
        project: "",
        repository: { id: 10, fullName: scheduledRepo.fullName },
        ci: {
          base: "d".repeat(40),
          branch: "main",
          dependencies: "/fixture/node_modules",
        },
      };
      let instant = new Date(scheduled.nextAt);
      const simulate = (number: number, failed = true) =>
        discover(
          db,
          scheduledRepo.id,
          ciReview,
          new AbortController().signal,
          async () => {
            if (!number) throw Error("fixture outage");
            return {
              failed,
              url: `https://github.com/fixture/schedule/actions/runs/${number}`,
            };
          },
          () => instant,
        );
      expect(await simulate(1, false)).toBe(true);
      expect(await simulate(1, false)).toBe(false);
      for (const number of [2, 2, 3]) {
        instant = new Date(+instant + 300000);
        expect(await simulate(number)).toBe(true);
      }
      expect(await simulate(4)).toBe(false);
      const log = (await browser.get(schedulePath).expect(200)).body;
      expect(
        log.observations.map((entry: { outcome: string }) => entry.outcome),
      ).toEqual(["HEALTHY", "QUEUED", "DUPLICATE", "QUEUED"]);
      expect(log.remainingRepairs).toBe(0);
      await other.get(`${schedulePath}/export`).expect(404);
      const exported = await browser.get(`${schedulePath}/export`).expect(200);
      const lines = String(exported.text ?? exported.body)
        .trim()
        .split("\n");
      expect(lines.map((line) => JSON.parse(line))).toEqual(log.observations);
      expect(await tick(scheduledRepo.id)).toBe(false);
      await browser.post(`${schedulePath}/cancel`).expect(200);
      expect(
        await db.patrol.count({
          where: { scheduleId: scheduled.id, status: "CANCELLED" },
        }),
      ).toBe(2);
      const unavailable = (
        await browser.post(schedules).send(requestBody).expect(201)
      ).body;
      instant = new Date(unavailable.nextAt);
      for (const delay of [60000, 120000, 240000]) {
        expect(await simulate(0)).toBe(true);
        instant = new Date(+instant + delay);
      }
      expect(await simulate(0)).toBe(false);
      expect(
        (await browser.get(`${schedules}/${unavailable.id}`).expect(200)).body,
      ).toMatchObject({ failures: 3, remainingRepairs: 2 });
      expect(JSON.stringify(record)).not.toContain("private failure data");
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  } finally {
    await db.$disconnect();
    await server.stop();
    await pg.close();
  }
}, 60000);
