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

it("recovers the saved proposal after a commit interruption and preserves the verification after a projection failure", async () => {
  vi.clearAllMocks();
  const root = await mkdtemp(join(tmpdir(), "batops-interrupt-"));
  const id = randomUUID();
  const review = {
    repository: { id: 12, fullName: "example/demo" },
    project: "demo",
    userId: "owner",
  };
  const origins = new Set<string>();
  let failProjection = true;
  const run = () =>
    runWorkflow(
      root,
      id,
      async (state) => {
        origins.add(state.omegaId);
        if (state.result && failProjection) throw Error("lost projection");
      },
      new AbortController().signal,
      review,
    );
  try {
    vi.mocked(commitCandidate).mockRejectedValueOnce(
      Error("commit interrupted"),
    );
    await expect(run()).rejects.toThrow();
    await expect(run()).rejects.toThrow();
    failProjection = false;
    await run();
    expect(origins.size).toBe(1);
    expect(propose).toHaveBeenCalledTimes(1);
    expect(commitCandidate).toHaveBeenCalledTimes(2);
    await expect(
      runWorkflow(root, id, async () => {}, new AbortController().signal, {
        ...review,
        userId: "other",
      }),
    ).rejects.toThrow("binding changed");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
it("does not repeat an ambiguous model request when resuming", async () => {
  vi.clearAllMocks();
  const root = await mkdtemp(join(tmpdir(), "batops-unknown-"));
  const id = randomUUID();
  const run = () =>
    runWorkflow(root, id, async () => {}, new AbortController().signal, {
      repository: { id: 12, fullName: "example/demo" },
      project: "demo",
      userId: "owner",
    });
  try {
    vi.mocked(propose).mockRejectedValueOnce(Error("connection lost"));
    await expect(run()).rejects.toThrow();
    await expect(run()).rejects.toThrow();
    expect(propose).toHaveBeenCalledTimes(1);
    expect(commitCandidate).not.toHaveBeenCalled();
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
