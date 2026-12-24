import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

// pnpm starts the sibling API and worker packages in their package directories.
// An idle signal never overrides an active database lease.
export async function idleWorker(
  userId: string,
  path = resolve("../worker/runs/worker-status.json"),
) {
  try {
    const value = JSON.parse(await readFile(path, "utf8"));
    const age = Date.now() - value.time;
    if (
      value.userId !== userId ||
      !Number.isFinite(age) ||
      age < 0 ||
      age > 15000 ||
      !["ci", "review", "sonar"].includes(value.mode) ||
      typeof value.repositoryId !== "string" ||
      typeof value.fullName !== "string"
    )
      return null;
    return {
      id: String(value.repositoryId),
      fullName: String(value.fullName),
      mode: String(value.mode),
    };
  } catch {
    return null;
  }
}
