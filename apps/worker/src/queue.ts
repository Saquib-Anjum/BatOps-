import { randomUUID } from "node:crypto";
import type { database } from "@batops/database";
import { runWorkflow } from "./omega.js";
import type { Review } from "./review.js";

type Db = ReturnType<typeof database>;
const leaseMs = 30000;
const active = ["INVESTIGATING", "GENERATING_FIX", "TESTING"] as const;
export async function consume(
  db: Db,
  repositoryId: string,
  root: string,
  signal: AbortSignal,
  review?: Review,
) {
  const prefix = review?.demo ? "demo-" : review ? "review-" : "fixture-";
  const now = new Date(),
    leaseOwner = prefix + randomUUID();
  const job = await db.$transaction(async (tx) => {
    const eligible = {
      repositoryId,
      ...(review
        ? {
            userId: review.userId,
            repository: {
              is: {
                fullName: review.repository.fullName,
                sonarProjectKey: review.project,
                OR: [
                  { githubRepositoryId: null },
                  { githubRepositoryId: String(review.repository.id) },
                ],
              },
            },
          }
        : {}),
      OR: [
        {
          status: "QUEUED" as const,
          scheduledAt: { lte: now },
          leaseOwner: null,
        },
        {
          status: { in: [...active] },
          leaseOwner: { startsWith: prefix },
          leaseUntil: { lt: now },
        },
      ],
    };
    const row = await tx.patrol.findFirst({
      where: eligible,
      orderBy: { scheduledAt: "asc" },
    });
    if (!row) return;
    const recovering = row.status !== "QUEUED";
    const status = recovering ? row.status : "INVESTIGATING";
    const { count } = await tx.patrol.updateMany({
      where: { ...eligible, id: row.id },
      data: {
        status,
        startedAt: row.startedAt ?? now,
        leaseOwner,
        heartbeatAt: now,
        leaseUntil: new Date(+now + leaseMs),
      },
    });
    if (!count) return;
    const run = recovering
      ? await tx.workflowExecution.update({
          where: { id: row.id, patrolId: row.id },
          data: { retryCount: { increment: 1 } },
        })
      : await tx.workflowExecution.create({
          data: {
            id: row.id,
            patrolId: row.id,
            startedAt: now,
            status,
            currentStep: review
              ? "Inspect health module"
              : "Fixture investigation",
          },
        });
    await tx.activityEvent.create({
      data: {
        patrolId: row.id,
        workflowExecutionId: run.id,
        agentName: "BatCore",
        eventType: recovering ? "run.interrupted" : "run.started",
        message: recovering
          ? "Worker lease recovered"
          : review
            ? review.demo
              ? "Local demo review started"
              : "Authorized health review started"
            : "Controlled fixture started",
      },
    });
    return { run, userId: row.userId };
  });
  if (!job) return false;
  const { id, patrolId } = job.run;
  const fence = () => ({
    id: patrolId,
    leaseOwner,
    leaseUntil: { gt: new Date() },
  });
  const abort = new AbortController();
  const combined = AbortSignal.any([
    signal,
    abort.signal,
    AbortSignal.timeout(review ? 240000 : 60000),
  ]);
  const heartbeat = setInterval(async () => {
    const time = new Date();
    try {
      if (
        !(
          await db.patrol.updateMany({
            where: fence(),
            data: { heartbeatAt: time, leaseUntil: new Date(+time + leaseMs) },
          })
        ).count
      )
        abort.abort();
    } catch {
      abort.abort();
    }
  }, 10000);
  try {
    if (job.run.retryCount > 3) throw Error("Recovery limit");
    await runWorkflow(
      root,
      id,
      async ({ checkpoint, omegaId, result }) => {
        combined.throwIfAborted();
        const done = checkpoint.phase === "finished";
        const repaired = checkpoint.completedNodeIds.includes("repair");
        const status = done
          ? review
            ? "NEEDS_REVIEW"
            : "COMPLETED"
          : repaired
            ? "TESTING"
            : "GENERATING_FIX";
        const completedAt = done ? new Date() : null;
        const currentStep = review
          ? done
            ? "Review required"
            : repaired
              ? "Verify local candidate"
              : "Generate health fix"
          : done
            ? "Fixture completed"
            : repaired
              ? "Verify fixture artifacts"
              : "Fixture proposal";
        await db.$transaction(async (tx) => {
          const checkpointRef = checkpoint.id;
          const existing = await tx.workflowExecution.findUniqueOrThrow({
            where: { id },
          });
          if (existing.checkpointRef === checkpointRef) return;
          if (
            existing.status !==
            (done ? "TESTING" : repaired ? "GENERATING_FIX" : "INVESTIGATING")
          )
            throw Error("Unexpected checkpoint");
          await tx.patrol.update({
            where: fence(),
            data: {
              status,
              completedAt,
              ...(done ? { leaseOwner: null, leaseUntil: null } : {}),
            },
          });
          await tx.workflowExecution.update({
            where: { id },
            data: {
              status,
              completedAt,
              currentStep,
              checkpointRef,
              externalWorkflowId: omegaId,
            },
          });
          const agentName = done
            ? "BatCore"
            : repaired
              ? "DarkKnight"
              : "BatSignal";
          if (!done)
            await tx.agentExecution.create({
              data: {
                agentName,
                workflowExecutionId: id,
                status: "COMPLETED",
                completedAt: new Date(),
                sanitizedOutput: {
                  fixture: !review || !!review.demo,
                  applied: false,
                },
              },
            });
          await tx.activityEvent.create({
            data: {
              agentName,
              patrolId,
              workflowExecutionId: id,
              eventType: done ? "run.completed" : "checkpoint.created",
              message: currentStep,
              metadata: {
                fixture: !review || !!review.demo,
                omegaId,
                checkpointRef,
              },
            },
          });
          if (done && review) {
            if (!result) throw Error("Missing verification");
            const incident = await tx.incident.create({
              data: {
                repositoryId,
                patrolId,
                title: "Health status regression",
                description:
                  "The approved status function failed a range check.",
                fingerprint: "health-range",
                severity: "MEDIUM",
                status: "NEEDS_REVIEW",
                affectedFiles: ["src/health.ts"],
              },
            });
            await tx.workflowExecution.update({
              where: { id },
              data: { incidentId: incident.id },
            });
            await tx.repairAttempt.create({
              data: {
                incidentId: incident.id,
                workflowExecutionId: id,
                attemptNumber: 1,
                branchName: result.branch,
                commitSha: result.revision,
                patchSummary: "Local health range candidate",
                changedFiles: ["src/health.ts"],
                testStatus: result.test ? "PASSED" : "FAILED",
                qualityGateStatus: result.gate,
                status: "NEEDS_REVIEW",
              },
            });
            if (result.analysisId)
              await tx.qualityReport.create({
                data: {
                  repositoryId,
                  workflowExecutionId: id,
                  commitSha: result.revision,
                  analysisId: result.analysisId,
                  qualityGateStatus: result.gate,
                },
              });
            await tx.morningReport.create({
              data: {
                patrolId,
                userId: job.userId,
                incidentCount: 1,
                prCount: 0,
                summary: review.demo
                  ? "Demo candidate requires review"
                  : "Local candidate requires review",
                content: `# ${review.demo ? "Controlled demo" : "Health review"}
Candidate ${result.revision}

HTTP status checks ${result.test ? "passed" : "failed"}. Sonar gate ${result.gate}. Review decision ${result.decision}. No push or PR performed.`,
              },
            });
          } else if (done)
            await tx.morningReport.create({
              data: {
                patrolId,
                userId: job.userId,
                incidentCount: 0,
                prCount: 0,
                summary: "Controlled fixture completed",
                content:
                  "# Fixture only\nBatSignal identified a missing health check. DarkKnight proposed adding one. No repository was accessed or changed.",
              },
            });
        });
      },
      combined,
      review,
    );
  } catch {
    if (signal.aborted || abort.signal.aborted) return true;
    await db.$transaction(async (tx) => {
      await tx.patrol.update({
        where: fence(),
        data: {
          status: "NEEDS_REVIEW",
          completedAt: new Date(),
          leaseOwner: null,
          leaseUntil: null,
        },
      });
      await tx.workflowExecution.update({
        where: { id },
        data: {
          status: "NEEDS_REVIEW",
          completedAt: new Date(),
          currentStep: "Workflow stopped",
        },
      });
      await tx.activityEvent.create({
        data: {
          agentName: "BatCore",
          patrolId,
          workflowExecutionId: id,
          eventType: "run.failed",
          severity: "HIGH",
          message: "Workflow stopped. Inspect checkpoint and lease history.",
        },
      });
    });
  } finally {
    clearInterval(heartbeat);
  }
  return true;
}
