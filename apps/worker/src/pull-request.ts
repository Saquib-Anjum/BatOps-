import type { PullRequest } from "./broker.js";
import { assessCandidate, type CandidateEvidence } from "./candidate.js";

type Approval = {
  runId: string;
  repositoryId: string;
  revision: string;
  baseRevision: string;
  decision: "approved" | "rejected";
};
type Draft = {
  title: string;
  head: string;
  base: string;
  body: string;
  draft: true;
};

// An external trusted broker must load the approval and persist intent before
// calling this function. The worker has no writer and cannot publish.
export async function reconcileDraft(
  runId: string,
  expected: { repositoryId: string; head: string; projectKey: string },
  evidence: CandidateEvidence,
  approval: Approval,
  broker: {
    existingPullRequest(id: string): Promise<PullRequest | null>;
    defaultHead(): Promise<{ branch: string; sha: string }>;
    branchHead(branch: string): Promise<string>;
    createDraft(draft: Draft): Promise<PullRequest>;
  },
) {
  if (
    !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(runId) ||
    approval.runId !== runId ||
    approval.decision !== "approved" ||
    approval.repositoryId !== expected.repositoryId ||
    approval.revision !== expected.head ||
    assessCandidate(expected, evidence) !== "eligible-for-review"
  )
    throw Error("Candidate lacks approval or verification");
  const head = `batops/run-${runId}`;
  const base = await broker.defaultHead();
  if (
    base.sha !== approval.baseRevision ||
    head === base.branch ||
    (await broker.branchHead(head)) !== expected.head
  )
    throw Error("Branch moved");
  const existing = await broker.existingPullRequest(runId);
  if (existing) {
    if (existing.headSha !== expected.head || existing.state !== "open")
      throw Error("Prior PR requires reconciliation");
    return existing;
  }
  const created = await broker.createDraft({
    draft: true,
    head,
    base: base.branch,
    title: "Correct HTTP health status handling",
    body: `BatOps run ${runId}\n\nCorrects the status range in src/health.ts. Strict typecheck, module build and 501 HTTP checks passed. Sonar gate passed for ${expected.head}. Full application tests remain outside this review.`,
  });
  if (created.headSha !== expected.head || created.state !== "open")
    throw Error("Review draft before proceeding");
  return created;
}

// Only for a separate approval service with a repository-scoped PR writer.
// The patrol worker deliberately has no such credential or caller.
export async function submitApprovedDraft(
  config: import("./broker.js").GitHubConfig,
  runId: string,
  expected: { repositoryId: string; head: string; projectKey: string },
  evidence: CandidateEvidence,
  approval: Approval,
  issueWriteToken: () => Promise<string>,
  fetcher: typeof fetch = fetch,
) {
  const { createGitHubBroker, request } = await import("./broker.js");
  if (String(config.repository.id) !== expected.repositoryId)
    throw Error("Approval repository mismatch");
  const reader = await createGitHubBroker(config, fetcher);
  return reconcileDraft(runId, expected, evidence, approval, {
    ...reader,
    async createDraft(draft) {
      const result = await request(
        fetcher,
        "https://api.github.com",
        `/repos/${config.repository.fullName}/pulls`,
        await issueWriteToken(),
        draft,
      );
      if (
        !result ||
        typeof result !== "object" ||
        !("draft" in result) ||
        result.draft !== true ||
        !("number" in result)
      )
        throw Error("Unknown draft outcome");
      const recorded = await reader.existingPullRequest(runId);
      if (!recorded || recorded.number !== result.number)
        throw Error("Reconcile draft before retry");
      return recorded;
    },
  });
}
