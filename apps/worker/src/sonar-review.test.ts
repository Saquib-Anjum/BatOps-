import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { checkProject } from "./ci-checks.js";
import { askTirion } from "./execution.js";
import { runWorkflow } from "./omega.js";
import { sonarTask } from "./sonar-task.js";

const base = "a".repeat(40),
  revision = "b".repeat(40),
  path = "src/main.ts",
  before = "import type { X } from './x';\n";
vi.mock("./ci-checks.js", () => ({
  projectFiles: async () => new Map([[path, `${before}export {};`]]),
  checkProject: vi.fn(async () => ({
    build: true,
    test: true,
    lint: true,
    total: 2,
    passed: 2,
    failures: [],
  })),
}));
vi.mock("./workspace.js", () => ({
  fetchBase: async () => {},
  installCandidate: async () => revision,
  git: async (_: string, args: string[]) => {
    if (args[0] === "rev-parse" && args[1]?.endsWith("^")) return base;
    if (args[0] === "diff")
      return args[1] === "--name-only" ? path : `-${before}`;
    return revision;
  },
}));
vi.mock(import("./execution.js"), async (importOriginal) => ({
  ...(await importOriginal()),
  askTirion: vi.fn(async () => JSON.stringify([{ path, before, after: "" }])),
}));
it("replays a Sonar Omega run with fixture providers without repeating Tirion or claiming resolution", async () => {
  const root = await mkdtemp(join(tmpdir(), "sonar-"));
  try {
    const id = randomUUID();
    const task = sonarTask("demo", "one", [
      {
        component: `demo:${path}`,
        key: "one",
        line: 1,
        severity: "MINOR",
        rule: "typescript:S1128",
        message: "example",
      },
    ]);
    const review = {
      task,
      userId: "owner",
      repository: { id: 1, fullName: "org/demo" },
      project: "demo",
      ci: {
        issueKey: "one",
        base,
        branch: "main",
        dependencies: "/demo/node_modules",
      },
    };
    vi.stubGlobal("fetch", async (url: string) =>
      Response.json(
        url.includes("/actions/")
          ? {
              workflow_runs: [
                {
                  head_sha: base,
                  repository: { id: 1 },
                  head_repository: { id: 1 },
                  head_branch: "main",
                  status: "completed",
                  id: 42,
                  conclusion: "success",
                },
              ],
            }
          : url.includes("/branches/")
            ? { commit: { sha: base } }
            : {
                id: 1,
                full_name: "org/demo",
                private: false,
                default_branch: "main",
                size: 1,
              },
      ),
    );
    const results: unknown[] = [];
    const run = () =>
      runWorkflow(
        root,
        id,
        async ({ result }) => {
          if (result) results.push(result);
        },
        new AbortController().signal,
        review,
      );
    await run();
    await run();
    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({
      revision,
      gate: "UNVERIFIED",
      decision: "quality-unverified",
    });
    expect(results[1]).toEqual(results[0]);
    expect(askTirion).toHaveBeenCalledTimes(1);
    expect(checkProject).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
    await rm(root, { recursive: true, force: true });
  }
});
