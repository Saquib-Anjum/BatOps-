import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { database } from "@batops/database";
import { probeHealth } from "../../../worker/src/demo-health.js";
import { seedRepository } from "../../../worker/src/demo-repository.js";
import { consume } from "../../../worker/src/queue.js";

const [port, root, repositoryId, userId, mode] = process.argv.slice(2);
assert(/^\d{5}$/.test(port) && ["interrupt", "resume"].includes(mode));
const db = database(
  `postgresql://postgres:postgres@127.0.0.1:${port}/postgres`,
);
const signal = AbortSignal.timeout(190000);
try {
  const claimed = await consume(db, repositoryId, root, signal, {
    userId,
    repository: { id: 1, fullName: "demo/health" },
    project: "demo",
    demo: {
      async prepare(bare) {
        assert.equal(mode, "interrupt", "unexpected repeated investigation");
        const source = await readFile(
          new URL("../../../../demo-app/src/health.ts", import.meta.url),
          "utf8",
        );
        const sha = await seedRepository(bare, source, signal);
        return { source, sha };
      },
      async observe(stage, accepts204) {
        // Stop after the native final checkpoint and before the report transaction.
        if (stage === "candidate" && mode === "interrupt")
          process.kill(process.pid, "SIGKILL");
        const status = await probeHealth(accepts204);
        assert.equal(status, stage === "baseline" ? 503 : 200);
        console.log(`${stage} /health returned ${status}`);
      },
    },
  });
  assert(claimed, "Worker could not claim the demo patrol");
} finally {
  await db.$disconnect();
}
