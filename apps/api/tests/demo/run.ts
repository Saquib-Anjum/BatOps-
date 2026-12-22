import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomInt } from "node:crypto";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { join, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { database } from "@batops/database";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import request from "supertest";
import { renderDemo } from "../../../web/src/features/activity/render-demo.js";
import { createApp } from "../../src/app.js";
import { createAuth } from "../../src/auth.js";
import { parseEnv } from "../../src/env.js";
import { verifySSEReconnect } from "./network.js";

const port = randomInt(55000, 60000);
const pg = await PGlite.create();
for (const name of ["202612170001_auth", "202612170002_operations"]) {
  await pg.exec(
    await readFile(
      `packages/database/prisma/migrations/${name}/migration.sql`,
      "utf8",
    ),
  );
}
const socket = new PGLiteSocketServer({
  db: pg,
  maxConnections: 4,
  host: "127.0.0.1",
  port,
});
await socket.start();
const env = parseEnv({
  NODE_ENV: "test",
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
  FRONTEND_URL: "http://localhost:5173",
  BETTER_AUTH_URL: "http://localhost:5000",
  BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
});
const db = database(env.DATABASE_URL);
const app = createApp(
  env,
  createAuth(env, prismaAdapter(db, { provider: "postgresql" })),
  () => db.$queryRaw`SELECT 1`,
  db,
);
const server = app.listen(0, "127.0.0.1");
await once(server, "listening");
try {
  const address = server.address();
  assert(address && typeof address !== "string");
  const client = request.agent(server);
  const signup = await client
    .post("/api/auth/sign-up/email")
    .set("Origin", env.FRONTEND_URL)
    .send({
      email: "demo@example.org",
      name: "Demo",
      password: randomBytes(20).toString("hex"),
    })
    .expect(200);
  const cookie = signup.get("Set-Cookie")?.[0]?.split(";")[0];
  assert(cookie);
  const owner = (await client.get("/api/dashboard/overview").expect(200)).body
    .user.id;
  const repo = (
    await client
      .post("/api/repositories")
      .send({ owner: "demo", name: "health", sonarProjectKey: "demo" })
      .expect(201)
  ).body;
  const patrol = (
    await client
      .post("/api/patrols")
      .send({
        repositoryId: repo.id,
        scheduledAt: new Date(Date.now() + 1500).toISOString(),
      })
      .expect(201)
  ).body;
  const id = patrol.id;
  const runs = resolve("apps/worker/runs");
  await mkdir(runs, { recursive: true, mode: 0o700 });
  const root = await mkdtemp(join(runs, "demo-"));
  console.log("Controlled demo", id, root);
  const stream = `http://127.0.0.1:${address.port}/api/activity/stream?patrolId=${id}`;
  const first = await verifySSEReconnect(
    stream,
    cookie,
    "0",
    (e) => JSON.parse(e.data).eventType === "QUEUED",
  );
  async function worker(mode: string) {
    const child = spawn(
      process.execPath,
      [
        "--import",
        "tsx",
        "apps/api/tests/demo/worker.ts",
        String(port),
        root,
        repo.id,
        owner,
        mode,
      ],
      {
        stdio: "inherit",
        env: { PATH: process.env.PATH, HOME: process.env.HOME },
        timeout: 200000,
      },
    );
    const [code, signal] = await once(child, "exit");
    assert.deepEqual(
      [code, signal],
      mode === "interrupt" ? [null, "SIGKILL"] : [0, null],
    );
  }
  await delay(Math.max(0, Date.parse(patrol.scheduledAt) - Date.now()));
  await worker("interrupt");
  const pending = await db.patrol.findUniqueOrThrow({ where: { id } });
  assert.equal(pending.status, "TESTING");
  assert(pending.leaseUntil);
  console.log(
    "Worker killed after local commit. Waiting for the original lease to expire.",
  );
  const wait = pending.leaseUntil.getTime() - Date.now();
  await delay(Math.max(0, wait) + 150);
  await worker("resume");
  const resumed = await verifySSEReconnect(
    stream,
    cookie,
    first.at(-1)?.id ?? "0",
    (e) => JSON.parse(e.data).eventType === "run.completed",
  );
  const events = [...first, ...resumed].map((e) => JSON.parse(e.data));
  assert.deepEqual(
    events.map((e) => e.eventType),
    [
      "QUEUED",
      "run.started",
      "checkpoint.created",
      "checkpoint.created",
      "run.interrupted",
      "run.completed",
    ],
  );
  assert(
    events.every(
      (e, i) =>
        e.patrolId === id && (!i || e.sequence > events[i - 1].sequence),
    ),
  );
  const html = renderDemo([...events, ...events]);
  assert.equal(html.match(/Review required/g)?.length, 1);
  assert(html.includes("Worker lease recovered"));
  const overview = (await client.get("/api/dashboard/overview").expect(200))
    .body;
  assert.equal(overview.activePatrol, null);
  assert.equal(overview.counts.incidents, 1);
  assert.equal(overview.counts.pullRequests, 0);
  const execution = (await client.get(`/api/executions/${id}`).expect(200))
    .body;
  assert.equal(execution.retryCount, 1);
  assert.equal(execution.status, "NEEDS_REVIEW");
  assert.equal(
    (await client.get(`/api/executions/${id}/steps`).expect(200)).body.items
      .length,
    2,
  );
  const reports = (await client.get("/api/reports").expect(200)).body.items;
  assert.equal(reports.length, 1);
  const report = (
    await client.get(`/api/reports/${reports[0].id}/export`).expect(200)
  ).text;
  assert.match(report, /HTTP status checks passed\. Sonar gate UNVERIFIED/);
  const attempts = await db.repairAttempt.findMany({
    where: { workflowExecutionId: id },
  });
  assert.equal(attempts.length, 1);
  const dir = join(root, id);
  const logs = await readFile(join(dir, "events.jsonl"), "utf8");
  assert.equal(logs.match(/"event":"started"/g)?.length, 2);
  await writeFile(join(dir, "morning-report.md"), report);
  await writeFile(join(dir, "activity.html"), html);
  const summary = {
    id,
    revision: attempts[0].commitSha,
    mode: "controlled demo",
    status: execution.status,
    events: events.map((e) => e.eventType),
    recoveries: execution.retryCount,
    attempts: attempts.length,
    reports: reports.length,
    quality: "UNVERIFIED",
    pullRequests: 0,
  };
  await writeFile(join(dir, "evidence.json"), JSON.stringify(summary, null, 2));
  console.log(summary);
} finally {
  server.closeAllConnections();
  server.close();
  await db.$disconnect();
  await socket.stop();
  await pg.close();
}
