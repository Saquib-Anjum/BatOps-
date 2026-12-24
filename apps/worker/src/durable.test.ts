import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { receipt } from "./durable.js";
import { backoff } from "./scheduler.js";
import { git, installCandidate } from "./workspace.js";

it.each([
  "investigation",
  "proposal",
  "repair",
  "validation",
  "quality",
  "verification",
] as const)(
  "reuses the durable %s result and rejects changed inputs or damaged evidence",
  async (stage) => {
    const dir = await mkdtemp(join(tmpdir(), "batops-stage-"));
    try {
      const compute = vi.fn(async () => ({ fixture: true }));
      await receipt(dir, stage, "bound", compute);
      expect(await receipt(dir, stage, "bound", compute)).toEqual({
        fixture: true,
      });
      await expect(receipt(dir, stage, "other", compute)).rejects.toThrow();
      await writeFile(join(dir, `${stage}.receipt.json`), "{}");
      await expect(receipt(dir, stage, "bound", compute)).rejects.toThrow();
      expect(compute).toHaveBeenCalledTimes(1);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  },
);
it("reconciles a local branch after the ref update and rejects a different tree", async () => {
  const dir = await mkdtemp(join(tmpdir(), "batops-git-"));
  const signal = AbortSignal.timeout(5000);
  const run = async (args: string[], input?: string) =>
    (await git(dir, args, signal, input)).trim();
  try {
    await run(["init", "--bare", "--template="]);
    const tree = await run(["mktree"], "");
    const base = await run(["commit-tree", tree, "-m", "base"]);
    const candidate = await run([
      "commit-tree",
      tree,
      "-p",
      base,
      "-m",
      "candidate",
    ]);
    const ref = "refs/heads/batops/run-fixture";
    const install = (expected: string) =>
      installCandidate(dir, ref, candidate, base, expected, signal);
    expect(await install(tree)).toBe(candidate);
    expect(await install(tree)).toBe(candidate);
    await expect(install("0".repeat(40))).rejects.toThrow("Conflicting");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
it("bounds exponential discovery delays", () => {
  expect([1, 2, 3, 100].map(backoff)).toEqual([60000, 120000, 240000, 900000]);
});
