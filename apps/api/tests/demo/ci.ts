// Opt-in integration check. Live public GitHub and Tirion, disposable local DB.
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";
import { database } from "@batops/database";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { required } from "../../../worker/src/access.js";
import { consume } from "../../../worker/src/queue.js";

const dependencies = required("BATOPS_CI_NODE_MODULES");
const root = await mkdtemp(join(tmpdir(), "batops-public-ci-"));
const pg = await PGlite.create();
for (const migration of ["202612170001_auth", "202612170002_operations"]) {
  await pg.exec(
    await readFile(
      new URL(
        `../../../../packages/database/prisma/migrations/${migration}/migration.sql`,
        import.meta.url,
      ),
      "utf8",
    ),
  );
}
const port = 55000 + Math.floor(Math.random() * 5000);
const server = new PGLiteSocketServer({ db: pg, host: "127.0.0.1", port });
await server.start();
const db = database(
  `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
  1,
);
try {
  const userId = "local-test",
    owner = "saquib-anjum",
    name = "batops-demo-repo",
    fullName = `${owner}/${name}`;
  await db.user.create({
    data: { id: userId, email: "fixture@example.invalid", name: "Local test" },
  });
  const repo = await db.repository.create({
    data: { userId, owner, name, fullName },
  });
  const patrol = await db.patrol.create({
    data: {
      userId,
      repositoryId: repo.id,
      status: "QUEUED",
      scheduledAt: new Date(),
      durationMinutes: 5,
      monitoringInterval: 60,
      maxRepairAttempts: 1,
    },
  });
  console.log("Local workspace", join(root, patrol.id));
  const review = {
    userId,
    project: "",
    repository: { id: 1507442573, fullName },
    ci: {
      base: "8c6f0ca6eb2e645abcf7a49a90b05c9c5137a002",
      branch: "main",
      dependencies,
    },
  };
  const tick = () =>
    consume(
      db,
      repo.id,
      relative(process.cwd(), root),
      new AbortController().signal,
      review,
    );
  if (!(await tick()) || (await tick())) throw Error("Unexpected queue state");
  const incident = await db.incident.findFirstOrThrow({
    where: { patrolId: patrol.id },
  });
  console.log(incident.description, incident.affectedFiles);
  const attempt = await db.repairAttempt.findFirstOrThrow({
    where: { incidentId: incident.id },
  });
  const report = await db.morningReport.findUniqueOrThrow({
    where: { patrolId: patrol.id },
  });
  if (
    attempt.testStatus !== "PASSED" ||
    !report.content.includes("lint passed") ||
    !report.content.includes("build passed") ||
    report.prCount !== 0
  )
    throw Error("Candidate incomplete");
  console.log(
    "Verified local candidate",
    attempt.commitSha,
    attempt.qualityGateStatus,
  );
} finally {
  await db.$disconnect();
  await server.stop();
  await pg.close();
}
