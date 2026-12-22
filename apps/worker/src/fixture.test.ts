import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { runWorkflow } from "./omega.js";

it("rejects traversal before creating a run", async () => {
  await expect(
    runWorkflow("runs", "../outside", async () => {}),
  ).rejects.toThrow("Invalid fixture run ID");
});

it("replays finished projection without rerunning agents and rejects damaged evidence", async () => {
  const root = await mkdtemp(join(tmpdir(), "batops-"));
  try {
    const phases: string[] = [];
    const run = () =>
      runWorkflow(root, "example", async ({ checkpoint }) => {
        phases.push(checkpoint.phase);
      });
    await run();
    await run();
    expect(phases).toEqual([
      "after_superstep",
      "after_superstep",
      "finished",
      "finished",
    ]);
    const dir = join(root, "example");
    const events = await readFile(join(dir, "events.jsonl"), "utf8");
    expect(events.match(/"event":"started"/g)).toHaveLength(2);
    await writeFile(join(dir, "repair.json"), "{}");
    await expect(run()).rejects.toThrow("artifact mismatch");
    await writeFile(join(dir, "checkpoint.json"), "broken");
    await expect(run()).rejects.toThrow();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
