import type { database } from "@batops/database";
import type { draftBroker, Repository } from "./broker.js";
import { ensureOnce } from "./ensure-once.js";
import { applicationFile } from "./sonar-task.js";

type Db = ReturnType<typeof database>;
type Target = {
  intentId: string;
  repositoryId: string;
  userId: string;
  repository: Repository;
};
type Remote = Pick<
  Awaited<ReturnType<typeof draftBroker>>,
  "existingPullRequest" | "defaultHead" | "branchHead" | "create"
>;
const kind = "DRAFT_PR";
function requireEvidence(ok: unknown): asserts ok {
  if (!ok) throw Error("Draft authorization or evidence changed");
}
async function evidence(db: Pick<Db, "publicationIntent">, target: Target) {
  const row = await db.publicationIntent.findFirstOrThrow({
    where: {
      id: target.intentId,
      repositoryId: target.repositoryId,
      userId: target.userId,
      state: "APPROVED",
      revokedAt: null,
      decidedAt: { not: null },
    },
    include: {
      repository: true,
      attempt: {
        include: {
          incident: true,
          workflow: { include: { patrol: true } },
          checks: true,
        },
      },
    },
  });
  const { repository: r, attempt: a, candidateSha, baseSha, branchName } = row;
  const { incident: i, workflow: w } = a;
  const runId = i.patrolId;
  requireEvidence(
    r.fullName === target.repository.fullName &&
      (!r.githubRepositoryId ||
        r.githubRepositoryId === String(target.repository.id)) &&
      r.allowDrafts &&
      r.allowedCategories.includes("CI") &&
      r.policyVersion === row.policyVersion &&
      a.attemptNumber <= r.attemptLimit &&
      i.id === row.incidentId &&
      i.repositoryId === r.id &&
      !i.resolvedAt &&
      i.source === "CI" &&
      i.sourceKey === baseSha &&
      w.incidentId === i.id &&
      w.patrolId === runId &&
      w.patrol.userId === target.userId &&
      w.patrol.repositoryId === r.id &&
      a.status === "NEEDS_REVIEW" &&
      a.testStatus === "PASSED" &&
      ["OK", "UNVERIFIED"].includes(a.qualityGateStatus ?? "") &&
      a.commitSha === candidateSha &&
      a.baseSha === baseSha &&
      candidateSha !== baseSha &&
      /^[a-f0-9]{40}$/.test(candidateSha) &&
      /^[a-f0-9]{40}$/.test(baseSha) &&
      branchName === a.branchName &&
      branchName === `batops/run-${runId}` &&
      branchName !== r.defaultBranch &&
      a.changedFiles.length > 0 &&
      a.changedFiles.every((f) => applicationFile(f) || f === "package.json"),
  );
  const before = a.checks.find(
    (c) => c.phase === "BASELINE" && c.revision === baseSha,
  );
  const after = a.checks.find(
    (c) => c.phase === "CANDIDATE" && c.revision === candidateSha,
  );
  requireEvidence(
    before &&
      after &&
      before.total > 0 &&
      before.total === after.total &&
      after.passed === after.total &&
      after.testsOk &&
      after.buildOk &&
      after.lintOk &&
      !(before.testsOk && before.buildOk && before.lintOk),
  );
  const plan = i.repairPlan;
  const prefix = `https://github.com/${r.fullName}/actions/runs/`;
  requireEvidence(
    plan &&
      typeof plan === "object" &&
      !Array.isArray(plan) &&
      typeof plan.run === "string" &&
      plan.run.startsWith(prefix) &&
      /^\d+$/.test(plan.run.slice(prefix.length)),
  );
  const failed = [
    !before.testsOk && "tests",
    !before.lintOk && "lint",
    !before.buildOk && "build",
  ]
    .filter(Boolean)
    .join(", ");
  const title = `[BatOps] Repair failing ${failed} (${runId})`;
  const body = `Incident ${i.id} · [Failed Actions run](${plan.run})

Reproduced failures in ${failed} at ${baseSha}. The underlying cause requires human confirmation.

Tirion proposed changes in ${a.changedFiles.map((f) => `\`${f}\``).join(", ")}.
Tests passed ${before.passed}/${before.total} before and ${after.passed}/${after.total} after. Local lint and compilation passed.

Candidate ${candidateSha}. Sonar and remote checks require independent confirmation.
Risk unclassified. Review the diff and exact revision checks before approving. No automatic merge.
To roll back before merge, close this draft. After merge, revert through a reviewed pull request.`;
  return {
    runId,
    title,
    body,
    base: r.defaultBranch,
    branchName,
    baseSha,
    candidateSha,
    attemptId: a.id,
    incidentId: i.id,
    workflowId: w.id,
  };
}

// Trusted caller supplies operator pins. No request body or repository code controls the remote.
export async function publishApprovedDraft(
  db: Db,
  target: Target,
  remote: Remote,
) {
  const data = await evidence(db, target);
  const { runId, base, branchName, baseSha, candidateSha, title, body } = data;
  const { intentId } = target;
  async function heads() {
    const current = await remote.defaultHead();
    requireEvidence(
      current.branch === base &&
        current.sha === baseSha &&
        (await remote.branchHead(branchName)) === candidateSha,
    );
  }
  async function authorize() {
    await heads();
    requireEvidence(
      JSON.stringify(await evidence(db, target)) === JSON.stringify(data),
    );
  }
  const pr = await ensureOnce(
    async () => {
      await heads();
      return remote.existingPullRequest(runId);
    },
    async () =>
      (
        await db.remoteOperation.createMany({
          data: [{ intentId, kind }],
          skipDuplicates: true,
        })
      ).count === 1,
    () => remote.create(runId, base, title, body, authorize),
    (item) =>
      item.headSha === candidateSha &&
      item.state === "open" &&
      item.draft === true &&
      item.title === title,
  );
  const remoteId = String(pr.number);
  const url = `https://github.com/${target.repository.fullName}/pull/${remoteId}`;
  await db.$transaction(async (tx) => {
    const op = await tx.remoteOperation.upsert({
      where: { intentId_kind: { intentId, kind } },
      create: { intentId, kind },
      update: {},
    });
    if (op.completedAt) {
      requireEvidence(op.remoteId === remoteId);
      return;
    }
    const claimed = await tx.remoteOperation.updateMany({
      where: { intentId, kind, completedAt: null },
      data: { completedAt: new Date(), remoteId },
    });
    if (!claimed.count) return;
    await tx.pullRequest.create({
      data: {
        repositoryId: target.repositoryId,
        incidentId: data.incidentId,
        repairAttemptId: data.attemptId,
        githubPullRequestId: `${target.repository.id}:${remoteId}`,
        title,
        url,
        status: "DRAFT",
      },
    });
    await tx.morningReport.updateMany({
      where: { patrolId: runId, userId: target.userId },
      data: { prCount: { increment: 1 } },
    });
    await tx.activityEvent.create({
      data: {
        patrolId: runId,
        workflowExecutionId: data.workflowId,
        agentName: "BatCore",
        eventType: "publication.draft",
        message: `Confirmed draft #${remoteId} for ${candidateSha}. Human review required.`,
      },
    });
  });
  return url;
}

export async function observeDraft(
  db: Db,
  target: Target,
  read: Awaited<ReturnType<typeof import("./broker.js").checkReader>>,
) {
  const pins = await evidence(db, target);
  const operation = await db.remoteOperation.findFirstOrThrow({
    where: {
      intentId: target.intentId,
      kind,
      completedAt: { not: null },
      remoteId: { not: null },
    },
  });
  const number = Number(operation.remoteId);
  requireEvidence(Number.isSafeInteger(number) && number > 0);
  const status = await read(number, pins);
  await db.$transaction(async (tx) => {
    const current = await evidence(tx, target);
    requireEvidence(JSON.stringify(current) === JSON.stringify(pins));
    await tx.activityEvent.create({
      data: {
        patrolId: pins.runId,
        workflowExecutionId: pins.workflowId,
        agentName: "Robin",
        eventType: "publication.checks",
        message: `GitHub checks for draft #${number} at ${pins.candidateSha}: ${status}. Human review required.`,
      },
    });
  });
  return status;
}
