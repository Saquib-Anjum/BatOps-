import { mkdir } from "node:fs/promises";
import { git } from "./workspace.js";
export async function seedRepository(
  bare: string,
  before: string,
  signal: AbortSignal,
) {
  await mkdir(bare);
  const run = async (args: string[], input?: string) =>
    (await git(bare, args, signal, input)).trim();
  await run(["init", "--bare", "--template="]);
  const blob = await run(["hash-object", "-w", "--stdin"], before);
  await run([
    "update-index",
    "--add",
    "--cacheinfo",
    `100644,${blob},src/health.ts`,
  ]);
  const tree = await run(["write-tree"]);
  const base = await run(["commit-tree", tree, "-m", "Controlled demo"]);
  return base;
}
