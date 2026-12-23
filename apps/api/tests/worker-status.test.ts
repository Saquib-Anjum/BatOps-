import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { idleWorker } from "../src/worker-status.js";

it("only reports a fresh same-account worker", async () => {
  const dir = await mkdtemp(join(tmpdir(), "worker-status-"));
  try {
    const path = join(dir, "status.json");
    const update = (time: number) =>
      writeFile(
        path,
        JSON.stringify({
          userId: "one",
          time,
          repositoryId: "1",
          mode: "ci",
          fullName: "org/demo",
        }),
      );
    await update(Date.now());
    expect(await idleWorker("one", path)).toEqual({
      id: "1",
      mode: "ci",
      fullName: "org/demo",
    });
    expect(await idleWorker("other", path)).toBeNull();
    await update(Date.now() - 20000);
    expect(await idleWorker("one", path)).toBeNull();
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
