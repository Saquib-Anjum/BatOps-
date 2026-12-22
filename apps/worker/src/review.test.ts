import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import { propose } from "./execution.js";
import { runWorkflow } from "./omega.js";
import { commitCandidate } from "./workspace.js";

vi.mock("./access.js", () => ({
  credentials: async () => ({}),
  sonar: () => ({
    gateForRevision: async () => {
      throw Error("No matching revision");
    },
  }),
}));
vi.mock("./broker.js", () => ({
  createGitHubBroker: async () => ({
    defaultHead: async () => ({ sha: "a".repeat(40), branch: "main" }),
    existingPullRequest: async () => null,
    fetchBase: async () => {},
    sourceFile: async () =>
      "export function isHealthy(status:number):boolean{return status===200;}",
  }),
}));
vi.mock("./execution.js", () => ({
  validateModule: (s: string) => s,
  propose: vi.fn(async () => "test proposal"),
}));
vi.mock("./workspace.js", () => ({
  checkCommit: async (_: string, sha: string) => ({
    test: sha.startsWith("b"),
    typecheck: true,
    build: true,
  }),
  commitCandidate: vi.fn(async (_: string, id: string) => ({
    revision: "b".repeat(40),
    branch: `batops/run-${id}`,
  })),
}));
it("runs the review graph with mocked providers, retaining an unverified gate on replay", async () => {
  const root = await mkdtemp(join(tmpdir(), "batops-review-"));
  try {
    const id = randomUUID();
    const review = {
      repository: { id: 12, fullName: "example/demo" },
      project: "demo",
      userId: "owner",
    };
    const decisions: string[] = [];
    const run = () =>
      runWorkflow(
        root,
        id,
        async (s) => {
          if (s.result) decisions.push(s.result.decision);
        },
        new AbortController().signal,
        review,
      );
    await run();
    await run();
    expect(decisions).toEqual(["quality-unverified", "quality-unverified"]);
    expect(propose).toHaveBeenCalledTimes(1);
    expect(commitCandidate).toHaveBeenCalledTimes(1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
