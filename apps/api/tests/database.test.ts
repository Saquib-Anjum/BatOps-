import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { database } from "@batops/database";
import { prismaAdapter } from "@better-auth/prisma-adapter";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import request from "supertest";
import { expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { createAuth } from "../src/auth.js";
import { parseEnv } from "../src/env.js";

it("applies the migration and persists login across API instances in PGlite", async () => {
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
  const db = database(env.DATABASE_URL);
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
    const result = await request(instance())
      .get("/api/dashboard/overview")
      .set("Cookie", cookie)
      .expect(200);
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
  } finally {
    await db.$disconnect();
    await server.stop();
    await pg.close();
  }
}, 60000);
