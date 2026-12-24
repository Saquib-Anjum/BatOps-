import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { join } from "node:path";
import { atomicText } from "./durable.js";
import { execute, minimal, validateModule, verify } from "./execution.js";

const path = "src/health.ts";
const sha = /^[a-f0-9]{40}$/;
export function git(
  dir: string,
  args: string[],
  signal: AbortSignal,
  input?: string,
  env: Record<string, string> = {},
) {
  return execute(
    dir,
    "/usr/bin/git",
    [
      "-c",
      "core.hooksPath=/dev/null",
      "-c",
      "protocol.allow=never",
      "-c",
      "protocol.https.allow=always",
      "-c",
      "http.followRedirects=false",
      "-c",
      "credential.helper=",
      "-c",
      "fetch.fsckObjects=true",
      ...args,
    ],
    signal,
    {
      input,
      env: {
        ...minimal,
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_TERMINAL_PROMPT: "0",
        GIT_AUTHOR_NAME: "BatOps",
        GIT_AUTHOR_EMAIL: "batops@example.invalid",
        GIT_COMMITTER_NAME: "BatOps",
        GIT_COMMITTER_EMAIL: "batops@example.invalid",
        ...env,
      },
    },
  );
}

export async function fetchBase(
  dir: string,
  name: string,
  revision: string,
  token: string | null,
  signal: AbortSignal,
) {
  if (
    !sha.test(revision) ||
    !/^[-\w]+\/[\w.-]+$/.test(name) ||
    name.includes("..")
  )
    throw Error("Invalid fetch target");
  await mkdir(dir, { mode: 0o700 });
  await git(dir, ["init", "--bare", "--template="], signal);
  const auth = Buffer.from(`x-access-token:${token}`).toString("base64");
  await git(
    dir,
    [
      "fetch",
      "--no-tags",
      "--depth=1",
      "--no-recurse-submodules",
      `https://github.com/${name}.git`,
      revision,
    ],
    signal,
    undefined,
    token === null
      ? {}
      : {
          GIT_CONFIG_COUNT: "1",
          GIT_CONFIG_KEY_0: "http.https://github.com/.extraHeader",
          GIT_CONFIG_VALUE_0: `Authorization: Basic ${auth}`,
        },
  );
}

// CAS creates the local branch once. If a process died just after the
// update, accept only a commit with exactly the intended tree and parent.
export async function installCandidate(
  dir: string,
  ref: string,
  revision: string,
  base: string,
  tree: string,
  signal: AbortSignal,
) {
  const run = (args: string[]) => git(dir, args, signal);
  const existing = (
    await run(["for-each-ref", "--format=%(objectname)", ref])
  ).trim();
  if (!existing) {
    await run(["update-ref", ref, revision, "0".repeat(40)]);
    return revision;
  }
  if (
    !sha.test(existing) ||
    (await run(["show", "-s", "--format=%T %P", existing])).trim() !==
      `${tree} ${base}`
  )
    throw Error("Conflicting local candidate");
  return existing;
}

export async function commitCandidate(
  dir: string,
  id: string,
  base: string,
  original: string,
  change: string,
  signal: AbortSignal,
) {
  if (!sha.test(base) || !/^[-a-f0-9]{36}$/.test(id) || original === change)
    throw Error("Invalid candidate");
  validateModule(original);
  validateModule(change);
  const run = (args: string[], input?: string) => git(dir, args, signal, input);
  if (
    !(await run(["ls-tree", base, "--", path])).startsWith("100644 blob ") ||
    (await run(["show", `${base}:${path}`])) !== original
  )
    throw Error("Base mismatch");
  const branch = `batops/run-${id}`;
  const ref = `refs/heads/${branch}`;
  await run(["read-tree", base]);
  const blob = (await run(["hash-object", "-w", "--stdin"], change)).trim();
  await run(["update-index", "--cacheinfo", `100644,${blob},${path}`]);
  const tree = (await run(["write-tree"])).trim();
  const revision = (
    await run([
      "commit-tree",
      tree,
      "-p",
      base,
      "-m",
      "Correct health status range",
    ])
  ).trim();
  if (
    !sha.test(revision) ||
    (await run(["diff", "--name-only", base, revision])) !== `${path}\n`
  )
    throw Error("Unexpected change");
  const installed = await installCandidate(
    dir,
    ref,
    revision,
    base,
    tree,
    signal,
  );
  await atomicText(
    join(dir, ".."),
    "candidate.patch",
    await run(["diff", "--no-ext-diff", base, installed, "--", path]),
  );
  return { branch, revision: installed };
}

export async function checkCommit(
  dir: string,
  revision: string,
  signal: AbortSignal,
) {
  if (!sha.test(revision)) throw Error("Invalid revision");
  const work = await mkdtemp(join(dir, "../checks-"));
  try {
    return await verify(
      work,
      await git(dir, ["show", `${revision}:${path}`], signal),
      signal,
    );
  } finally {
    await rm(work, { recursive: true, force: true });
  }
}
