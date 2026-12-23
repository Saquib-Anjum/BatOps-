import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative } from "node:path";
import { expect, it, vi } from "vitest";
import { checkProject, parseSuite } from "./ci-checks.js";
import { execute } from "./execution.js";

vi.mock("./workspace.js", () => ({
  git: async (_dir: string, args: string[]) =>
    args[0] === "ls-tree"
      ? "100644 blob abc\tpackage.json\n100644 blob def\ttests/a.test.ts"
      : "{}",
}));
vi.mock("./execution.js", () => ({
  execute: vi.fn(async (_cwd: string, _command: string, args: string[]) =>
    args.includes("--reporter=json")
      ? '{"numTotalTests":27,"numPassedTests":18}'
      : args.includes("--format")
        ? '[{"messages":[]}]'
        : "",
  ),
}));

it("binds absolute sandbox sources when the worker starts with a relative runs directory", async () => {
  const root = await mkdtemp(join(tmpdir(), "relative-ci-"));
  try {
    const bare = relative(process.cwd(), join(root, "repository.git"));
    const result = await checkProject(
      bare,
      "a".repeat(40),
      "/approved/node_modules",
      new AbortController().signal,
    );
    expect(result).toMatchObject({ total: 27, passed: 18, test: false });
    expect(execute).toHaveBeenCalledTimes(3);
    for (const [cwd, , args] of vi.mocked(execute).mock.calls) {
      expect(isAbsolute(cwd)).toBe(true);
      args.forEach((arg, index) => {
        if (arg === "--ro-bind") expect(isAbsolute(args[index + 1])).toBe(true);
      });
    }
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
it.each([
  "",
  "not-json",
  "null",
  "{}",
  '{"numTotalTests":0,"numPassedTests":0}',
  '{"numTotalTests":1,"numPassedTests":2}',
])("rejects invalid Vitest evidence %s", (output) => {
  expect(() => parseSuite(output)).toThrow("Invalid Vitest JSON report");
});
