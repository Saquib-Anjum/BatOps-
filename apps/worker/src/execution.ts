import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

export const minimal = {
  PATH: "/usr/bin:/bin",
  LANG: "C.UTF-8",
  HOME: "/nonexistent",
};
export function execute(
  cwd: string,
  command: string,
  args: string[],
  signal: AbortSignal,
  options: {
    input?: string;
    env?: Record<string, string>;
    timeout?: number;
    onCheckFailure?: (output: string) => void;
  } = {},
): Promise<string> {
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd,
      env: options.env ?? minimal,
      detached: true,
      shell: false,
      stdio: "pipe",
    });
    let failed = false,
      size = 0;
    const buffers: Buffer[] = [];
    function stop() {
      failed = true;
      if (child.pid)
        try {
          process.kill(-child.pid, "SIGKILL");
        } catch {
          /* already exited */
        }
    }
    const timer = setTimeout(stop, options.timeout ?? 20000);
    signal.addEventListener("abort", stop, { once: true });
    child.once("error", stop);
    child.stdin.on("error", () => {
      /* early exit is handled by close */
    });
    child.stdin.end(options.input);
    for (const stream of [child.stdout, child.stderr])
      stream.on("data", (chunk: Buffer) => {
        size += chunk.length;
        if (size > 131072) stop();
        else if (stream === child.stdout) buffers.push(chunk);
      });
    child.once("close", (code) => {
      clearTimeout(timer);
      signal.removeEventListener("abort", stop);
      if (!failed && !signal.aborted && code === 1)
        options.onCheckFailure?.(Buffer.concat(buffers).toString("utf8"));
      if (failed || code !== 0 || signal.aborted)
        reject(Error("Bounded subprocess failed"));
      else resolve(Buffer.concat(buffers).toString("utf8"));
    });
  });
}

// Limit this initial repair to one pure expression. Reject extra declarations,
// comments, imports and embedded instructions before any model invocation.
export function validateModule(source: string) {
  if (source.length > 512) throw Error("Unsupported health module");
  const moduleText = source.trim();
  // A line terminator after return would end the statement before the expression.
  const header =
    /^export\s+function\s+isHealthy\s*\(\s*status\s*:\s*number\s*\)\s*:\s*boolean\s*\{\s*return[^\S\r\n\u2028\u2029]+/.exec(
      moduleText,
    );
  if (!header || !moduleText.endsWith("}"))
    throw Error("Unsupported health module");
  const body = moduleText.slice(header[0].length, -1).trimEnd();
  const expression = body.endsWith(";") ? body.slice(0, -1) : body;
  if (
    !/^(?:status|[\d<>=!&|()])(?:status|[\d\s<>=!&|()]){0,199}$/.test(
      expression,
    )
  )
    throw Error("Unsupported health module");
  return source;
}

export function unwrapAnswer(answer: string, language: "json" | "typescript") {
  const opening =
    language === "json" ? /^```(?:json)?/ : /^```(?:typescript|ts)?/;
  const content = answer.trim().replace(opening, "");
  return (content.endsWith("```") ? content.slice(0, -3) : content).trim();
}

export async function propose(
  dir: string,
  source: string,
  signal: AbortSignal,
) {
  const prompt = `Return only raw TypeScript source without markdown. Keep the exported signature. Fix isHealthy to accept exactly HTTP 200 through 299 inclusive. Use only comparisons with status and integer constants joined by &&. No comments or imports. Current source:\n${validateModule(source)}`;
  const answer = await askTirion(dir, prompt, signal);
  return validateModule(`${unwrapAnswer(answer, "typescript")}\n`);
}

export async function verify(dir: string, source: string, signal: AbortSignal) {
  const file = join(dir, "health.ts");
  await writeFile(file, validateModule(source), { mode: 0o600, flag: "wx" });
  const compiler = dirname(
    dirname(createRequire(import.meta.url).resolve("typescript")),
  );
  const args = [
    "--as=2147483648",
    "--cpu=15",
    "--nproc=512",
    "--fsize=8388608",
    "--nofile=128",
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
    compiler,
    "/ts",
    "--ro-bind",
    file,
    "/work/health.ts",
    "--dev",
    "/dev",
    "--proc",
    "/proc",
    "--size",
    "16777216",
    "--tmpfs",
    "/out",
    "--chdir",
    "/work",
    "--clearenv",
    "/node",
    "--max-old-space-size=256",
    "--jitless",
  ];
  const run = (command: string[]) =>
    execute(dir, "/usr/bin/prlimit", [...args, ...command], signal);
  const tsc = [
    "/ts/bin/tsc",
    "--strict",
    "--target",
    "ES2022",
    "--lib",
    "ES2022",
    "--module",
    "commonjs",
    "health.ts",
  ];
  await run([...tsc, "--noEmit"]);
  const js = await run([
    "-e",
    `const ts=require('/ts'); const source=require('node:fs').readFileSync('health.ts','utf8'); process.stdout.write(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)`,
  ]);
  if (!js.trim() || js.length > 4096) throw Error("Invalid compiler output");
  const result = await run([
    "-e",
    `${js}\nprocess.stdout.write(JSON.stringify(Array.from({length:501},(_,i)=>exports.isHealthy(i+100))))`,
  ]);
  return {
    accepts204: JSON.parse(result)[104] === true,
    typecheck: true,
    build: true,
    test:
      result ===
      JSON.stringify(
        Array.from({ length: 501 }, (_, i) => i >= 100 && i < 200),
      ),
  };
}

export async function askTirion(
  dir: string,
  prompt: string,
  signal: AbortSignal,
) {
  const home = homedir();
  return execute(
    dir,
    join(home, ".local/bin/tirion"),
    [
      "--in-process",
      "--access",
      "manual",
      "--deny-tool",
      "*",
      "--no-subagents",
      "--no-memory-auto-save",
      "--shell-sandbox",
      "required",
      "--prompt-permission-mode",
      "fail-on-ask",
      "--max-model-requests",
      "1",
      "--timeout",
      "100",
      "--prompt",
      "-",
    ],
    signal,
    {
      input: prompt,
      timeout: 110000,
      env: {
        ...minimal,
        HOME: home,
        PATH: `${dirname(process.execPath)}:/usr/bin:/bin`,
      },
    },
  );
}
