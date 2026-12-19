import { describe, expect, it } from "vitest";
import { assessCandidate } from "./candidate.ts";

describe("candidate review policy (fixtures, no provider calls)", () => {
  const revision = "a".repeat(40);
  const expected = { repositoryId: "42", head: revision, projectKey: "demo" };
  const sonar = { revision, projectKey: "demo", analysisId: "1", status: "OK" };
  const evidence = {
    repositoryId: "42",
    revision,
    test: true,
    typecheck: true,
    build: true,
    sonar,
  };

  it("accepts matching evidence for review only", () => {
    expect(assessCandidate(expected, evidence)).toBe("eligible-for-review");
  });

  it.each([{ repositoryId: "43" }, { revision: "b".repeat(40) }])(
    "rejects results for a different candidate: %o",
    (change) => {
      expect(assessCandidate(expected, { ...evidence, ...change })).toBe(
        "candidate-mismatch",
      );
    },
  );

  it.each(["test", "typecheck", "build"])("requires %s", (check) => {
    expect(assessCandidate(expected, { ...evidence, [check]: false })).toBe(
      "checks-incomplete",
    );
  });

  it.each([
    null,
    { ...sonar, status: "ERROR" },
    { ...sonar, status: "NONE" },
    { ...sonar, analysisId: " " },
    { ...sonar, revision: "b".repeat(40) },
    { ...sonar, projectKey: "other" },
  ])("rejects missing, failed or unrelated analysis: %o", (analysis) => {
    expect(assessCandidate(expected, { ...evidence, sonar: analysis })).toBe(
      "quality-unverified",
    );
  });
});
