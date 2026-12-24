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

it.each([1, 2, 3])(
  "resumes Omega after losing projection %i without repeating prior agents",
  async (boundary) => {
    const root = await mkdtemp(join(tmpdir(), "omega-stop-"));
    try {
      const checkpoints: string[] = [],
        origins = new Set<string>();
      let stop = true;
      const run = () =>
        runWorkflow(root, "interrupt", async (state) => {
          origins.add(state.omegaId);
          checkpoints.push(state.checkpoint.id);
          if (stop && checkpoints.length === boundary)
            throw Error("projection interrupted");
        });
      await expect(run()).rejects.toThrow();
      stop = false;
      await run();
      expect(origins.size).toBe(1);
      expect(checkpoints[boundary - 1]).toBe(checkpoints[boundary]);
      expect(new Set(checkpoints).size).toBe(3);
      const history = await readFile(
        join(root, "interrupt", "events.jsonl"),
        "utf8",
      );
      expect(history.match(/"event":"started"/g)).toHaveLength(2);
    } finally {
      await rm(root, { recursive: true, force: true });
    }
  },
);
