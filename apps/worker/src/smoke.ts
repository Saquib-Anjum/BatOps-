import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { seedRepository } from "./demo-repository.js";
import { propose, verify } from "./execution.js";
import { checkCommit, commitCandidate } from "./workspace.js";

const dir = await mkdtemp(join(tmpdir(), "batops-smoke-"));
const signal = AbortSignal.timeout(170000);
try {
  const before =
    "export function isHealthy(status: number): boolean { return status === 200; }";
  if ((await verify(dir, before, signal)).test)
    throw Error("Expected regression");
  console.log("Isolated baseline failed regression as expected");
  const candidate = process.argv.includes("--model")
    ? await propose(dir, before, signal)
    : "export function isHealthy(status: number): boolean { return status >= 200 && status < 300; }";
  console.log(
    process.argv.includes("--model")
      ? "Tirion generated a bounded proposal"
      : "Using fixed test proposal",
  );
  const bare = join(dir, "repository.git");
  const base = await seedRepository(bare, before, signal);
  const { revision } = await commitCandidate(
    bare,
    randomUUID(),
    base,
    before,
    candidate,
    signal,
  );
  if (!(await checkCommit(bare, revision, signal)).test)
    throw Error("Regression persists");
  console.log(
    "Isolated candidate passed strict typecheck, build and 501 status checks",
  );
} finally {
  await rm(dir, { recursive: true, force: true });
}
