import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { execute } from "./execution.js";
import { git } from "./workspace.js";

// Only copy regular files from the approved TypeScript project. Never check
// out hooks, links, npm configuration, local secrets or workflow scripts.
export async function projectFiles(
  bare: string,
  sha: string,
  signal: AbortSignal,
) {
  if (!/^[0-9a-f]{40}$/.test(sha)) throw Error("Invalid commit");
  const files = new Map<string, string>();
  const tree = await git(bare, ["ls-tree", "-r", sha], signal);
  for (const line of tree.split("\n")) {
    const file = line.split("\t")[1];
    if (
      !file ||
      !/^(?:(?:src|tests)\/[\w./-]+\.ts|package\.json|tsconfig\.json|eslint\.config\.js|vitest\.config\.ts)$/.test(
        file,
      )
    )
      continue;
    if (
      file.includes("..") ||
      !line.startsWith("100644 blob ") ||
      files.size >= 80
    )
      throw Error("Unsupported tree");
    const text = await git(bare, ["show", `${sha}:${file}`], signal);
    if (text.length > 16000 || text.includes("\0"))
      throw Error("Unsupported file");
    files.set(file, text);
  }
  if (
    !files.has("package.json") ||
    ![...files.keys()].some(
      (path) => path.startsWith("tests/") && path.endsWith(".test.ts"),
    )
  )
    throw Error("No test suite");
  return files;
}

export function parseSuite(output: string) {
  const message =
    "Invalid Vitest JSON report. Check the sandbox test configuration.";
  let report: unknown;
  try {
    report = JSON.parse(output);
  } catch {
    throw new Error(message);
  }
  if (
    typeof report !== "object" ||
    report === null ||
    !("numTotalTests" in report) ||
    !("numPassedTests" in report)
  )
    throw new Error(message);
  const { numTotalTests: total, numPassedTests: passed } = report;
  if (
    typeof total !== "number" ||
    typeof passed !== "number" ||
    !Number.isSafeInteger(total) ||
    !Number.isSafeInteger(passed) ||
    total <= 0 ||
    passed < 0 ||
    passed > total
  )
    throw new Error(message);
  return { total, passed };
}

export async function checkProject(
  bare: string,
  revision: string,
  deps: string,
  signal: AbortSignal,
) {
  const files = await projectFiles(bare, revision, signal);
  // Bubblewrap resolves bind sources from the child cwd, not the worker cwd.
  const dir = await mkdtemp(resolve(bare, "../ci-"));
  try {
    for (const [path, text] of files) {
      const out = join(dir, path);
      await mkdir(dirname(out), { recursive: true });
      await writeFile(out, text, { flag: "wx", mode: 0o600 });
    }
    await mkdir(join(dir, "node_modules"));
    await mkdir(join(dir, "dist"));
    await writeFile(join(dir, "hosts"), "127.0.0.1 localhost\n");
    const run = async (args: string[]) => {
      let failedOutput: string | undefined;
      signal.throwIfAborted();
      try {
        const output = await execute(
          dir,
          "/usr/bin/prlimit",
          [
            "--cpu=35",
            "--nproc=512",
            "--nofile=512",
            "--fsize=16777216",
            "--as=8589934592",
            "--",
            "/usr/bin/bwrap",
            "--unshare-all",
            "--die-with-parent",
            "--new-session",
            "--cap-drop",
            "ALL",
            "--ro-bind",
            "/usr",
            "/usr",
            "--symlink",
            "usr/lib",
            "/lib",
            "--symlink",
            "usr/lib64",
            "/lib64",
            "--ro-bind",
            process.execPath,
            "/node",
            "--ro-bind",
            join(dir, "hosts"),
            "/etc/hosts",
            "--ro-bind",
            dir,
            "/work",
            "--ro-bind",
            deps,
            "/work/node_modules",
            "--size",
            "67108864",
            "--tmpfs",
            "/tmp",
            "--size",
            "33554432",
            "--tmpfs",
            "/work/dist",
            "--dev",
            "/dev",
            "--proc",
            "/proc",
            "--chdir",
            "/work",
            "--clearenv",
            "--setenv",
            "PATH",
            "/usr/bin",
            "--setenv",
            "HOME",
            "/tmp",
            "--setenv",
            "CI",
            "true",
            "--setenv",
            "NODE_OPTIONS",
            "--max-old-space-size=384 --disable-wasm-trap-handler",
            "/node",
            ...args,
          ],
          signal,
          {
            timeout: 45000,
            onCheckFailure: (text) => {
              failedOutput = text;
            },
          },
        );
        return { ok: true, output };
      } catch (error) {
        if (failedOutput === undefined) throw error;
        return { ok: false, output: failedOutput };
      }
    };
    const compiler = await run(["node_modules/typescript/bin/tsc", "--strict"]);
    const tests = await run([
      "node_modules/vitest/vitest.mjs",
      "run",
      "--maxWorkers=1",
      "--minWorkers=1",
      "--no-cache",
      "--configLoader",
      "runner",
      "--reporter=json",
    ]);
    const eslint = await run([
      "node_modules/eslint/bin/eslint.js",
      "src",
      "tests",
      "--format",
      "json",
    ]);
    const { total, passed } = parseSuite(tests.output);
    let lintReport: unknown;
    try {
      lintReport = JSON.parse(eslint.output);
    } catch {
      throw Error(
        "Missing ESLint report. Check the sandbox lint configuration.",
      );
    }
    if (!Array.isArray(lintReport) || !lintReport.length)
      throw Error("Invalid ESLint report");
    const failures: string[] = [];
    for (const file of lintReport) {
      for (const issue of file.messages)
        if (issue.severity === 2 && failures.length < 25)
          failures.push(
            `${file.filePath}:${issue.line} ${issue.ruleId} ${issue.message}`.slice(
              0,
              240,
            ),
          );
    }
    return {
      build: compiler.ok,
      test: tests.ok && passed === total,
      lint: eslint.ok,
      failures,
      total,
      passed,
    };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
