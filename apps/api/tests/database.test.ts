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
import { consume } from "../../worker/src/queue.js";
import { createApp } from "../src/app.js";
import { createAuth } from "../src/auth.js";
import { parseEnv } from "../src/env.js";

it("persists login, enforces ownership and recovers an interrupted fixture in PGlite", async () => {
  const pg = await PGlite.create();
  const migration = await readFile(
    new URL(
      "../../../packages/database/prisma/migrations/202612170001_auth/migration.sql",
      import.meta.url,
    ),
    "utf8",
  );
  await pg.exec(migration);
  await pg.exec(
    await readFile(
      new URL(
        "../../../packages/database/prisma/migrations/202612170002_operations/migration.sql",
        import.meta.url,
      ),
      "utf8",
    ),
  );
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
    await other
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
      await db.repairAttempt.create({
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
