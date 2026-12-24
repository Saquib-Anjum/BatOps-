import type { Response, Router } from "express";
import { z } from "zod";
import type { database } from "../../../packages/database/src/index.js";

const revision = z.string().regex(/^[a-f0-9]{40}$/);
const policy = z.strictObject({
  policyVersion: z.int().nonnegative(),
  allowDrafts: z.boolean(),
  allowedCategories: z
    .array(z.enum(["HEALTH", "CI", "SONAR"]))
    .max(3)
    .refine((v) => new Set(v).size === v.length),
  attemptLimit: z.int().min(1).max(3),
  maxCostCents: z.int().min(0).max(1000000).nullable(),
});
const decision = z.strictObject({
  action: z.enum(["REQUEST", "APPROVE", "REJECT", "REVOKE"]),
  candidateSha: revision,
  baseSha: revision,
  policyVersion: z.int().nonnegative(),
});
function fail(res: Response, status: 404 | 409) {
  return res.status(status).json({
    error:
      status === 404
        ? { code: "NOT_FOUND", message: "Resource not found." }
        : {
            code: "CONFLICT",
            message:
              "Policy, evidence or publication state does not permit this action.",
          },
  });
}
export async function revokeDrafts(
  tx: Pick<ReturnType<typeof database>, "publicationIntent" | "activityEvent">,
  repositoryId: string,
  userId: string,
) {
  const pending = await tx.publicationIntent.findMany({
    where: { repositoryId, userId, state: { in: ["PENDING", "APPROVED"] } },
    select: {
      id: true,
      candidateSha: true,
      attempt: {
        select: {
          workflowExecutionId: true,
          incident: { select: { patrolId: true } },
        },
      },
    },
  });
  if (!pending.length) return;
  await tx.publicationIntent.updateMany({
    where: { id: { in: pending.map((row) => row.id) } },
    data: { state: "REVOKED", revokedAt: new Date() },
  });
  await tx.activityEvent.createMany({
    data: pending.map((row) => ({
      patrolId: row.attempt.incident.patrolId,
      workflowExecutionId: row.attempt.workflowExecutionId,
      agentName: "API",
      eventType: "publication.revoked",
      message: `Repository settings changed. Draft approval revoked for ${row.candidateSha}.`,
    })),
  });
}
export function publicationRoutes(r: Router, db: ReturnType<typeof database>) {
  r.put("/repositories/:id/policy", async (req, res) => {
    const id = z.uuid().parse(req.params.id),
      userId: string = res.locals.userId;
    const { policyVersion, ...data } = policy.parse(req.body);
    const result = await db.$transaction(async (tx) => {
      const [updated] = await tx.repository.updateManyAndReturn({
        where: { id, userId, policyVersion },
        data: { ...data, policyVersion: { increment: 1 } },
      });
      if (!updated)
        return (await tx.repository.findFirst({ where: { id, userId } }))
          ? 409
          : 404;
      await revokeDrafts(tx, id, userId);
      return updated;
    });
    return typeof result === "number" ? fail(res, result) : res.json(result);
  });
  r.post("/attempts/:id/publication", async (req, res) => {
    const id = z.uuid().parse(req.params.id),
      userId: string = res.locals.userId;
    const { action, ...binding } = decision.parse(req.body);
    const outcome = await db.$transaction(async (tx) => {
      const attempt = await tx.repairAttempt.findFirst({
        where: {
          id,
          incident: { repository: { userId } },
          workflow: { patrol: { userId } },
        },
        include: {
          incident: true,
          workflow: true,
          checks: true,
          publication: true,
        },
      });
      if (!attempt) return 404;
      const { incident, workflow, checks, publication } = attempt;
      if (
        workflow.incidentId !== incident.id ||
        workflow.patrolId !== incident.patrolId
      )
        return 404;
      const repositoryId = incident.repositoryId;
      // Serialize approval and policy updates on the same owned repository.
      const locked = await tx.$queryRaw<
        { id: string }[]
      >`SELECT id FROM "Repository" WHERE id=${repositoryId} AND "userId"=${userId} FOR UPDATE`;
      if (!locked.length) return 404;
      const repo = await tx.repository.findUniqueOrThrow({
        where: { id: repositoryId },
      });
      const target = {
        ...binding,
        attemptId: id,
        repositoryId,
        userId,
        incidentId: incident.id,
      };
      if (action === "REQUEST" || action === "APPROVE") {
        const before = checks.find(
          (c) => c.phase === "BASELINE" && c.revision === binding.baseSha,
        );
        const after = checks.find(
          (c) => c.phase === "CANDIDATE" && c.revision === binding.candidateSha,
        );
        if (
          !repo.allowDrafts ||
          repo.policyVersion !== binding.policyVersion ||
          !repo.allowedCategories.includes("CI") ||
          incident.source !== "CI" ||
          incident.sourceKey !== binding.baseSha ||
          incident.resolvedAt ||
          attempt.attemptNumber > repo.attemptLimit ||
          attempt.status !== "NEEDS_REVIEW" ||
          attempt.commitSha !== binding.candidateSha ||
          attempt.baseSha !== binding.baseSha ||
          attempt.branchName !== `batops/run-${workflow.patrolId}` ||
          attempt.branchName === repo.defaultBranch ||
          attempt.testStatus !== "PASSED" ||
          !["UNVERIFIED", "OK"].includes(attempt.qualityGateStatus ?? "") ||
          !before ||
          !after ||
          before.total !== after.total ||
          !after.testsOk ||
          !after.lintOk ||
          !after.buildOk ||
          (before.testsOk && before.lintOk && before.buildOk)
        )
          return 409;
      }
      let item: NonNullable<typeof publication>;
      if (action === "REQUEST") {
        if (publication) return 409;
        item = await tx.publicationIntent.create({
          data: { ...target, branchName: attempt.branchName },
        });
      } else {
        const [updated] = await tx.publicationIntent.updateManyAndReturn({
          where: {
            ...target,
            state: action === "REVOKE" ? "APPROVED" : "PENDING",
            ...(action === "APPROVE" ? { branchName: attempt.branchName } : {}),
          },
          data:
            action === "REVOKE"
              ? { state: "REVOKED", revokedAt: new Date() }
              : {
                  state: action === "APPROVE" ? "APPROVED" : "REJECTED",
                  decidedAt: new Date(),
                },
        });
        if (!updated) return 409;
        item = updated;
      }
      await tx.activityEvent.create({
        data: {
          patrolId: incident.patrolId,
          workflowExecutionId: workflow.id,
          agentName: "API",
          eventType: `publication.${item.state.toLowerCase()}`,
          message: `Draft publication decision ${item.state} for ${item.candidateSha}. No GitHub write performed.`,
        },
      });
      return item;
    });
    return typeof outcome === "number"
      ? fail(res, outcome)
      : res.status(action === "REQUEST" ? 201 : 200).json(outcome);
  });
}
