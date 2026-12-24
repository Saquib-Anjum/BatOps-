import { randomUUID } from "node:crypto";
import type { database } from "@batops/database";
import { sonar } from "./access.js";
import { readRun } from "./ci-review.js";
import { runWorkflow } from "./omega.js";
import type { Review } from "./review.js";
import { sonarTask } from "./sonar-task.js";

type Db = ReturnType<typeof database>;
const leaseMs = 30000;
const active = ["INVESTIGATING", "GENERATING_FIX", "TESTING"] as const;
function stoppedReview(
  status: string,
  demo: boolean,
  timeout: boolean,
  ci = false,
) {
  const guidance =
    status === "INVESTIGATING"
      ? ci
        ? "Check the approved public branch, commit, failing push run and sandbox dependencies."
        : "Check repository access and the approved src/health.ts regression."
      : status === "GENERATING_FIX"
        ? "Check Tirion availability and configuration."
        : status === "TESTING"
          ? ci
            ? "Check sandbox build, test and lint results and confirm the approved branch head is unchanged."
            : "Check local validation and Sonar results."
          : "Check the review workflow configuration.";
  return {
    title: `${demo ? "[Demo] " : ""}Review ${timeout ? "timed out" : "stopped"} during ${status === "INVESTIGATING" ? "investigation" : status === "GENERATING_FIX" ? "repair generation" : "testing"}`,
    description: `${guidance} No PR was published.`,
  };
}

export async function consume(
  db: Db,
  repositoryId: string,
  root: string,
  signal: AbortSignal,
  review?: Review,
  schedules = false,
) {
  const issueKey = review?.ci?.issueKey;
  const prefix = issueKey
    ? "sonar-"
    : review?.ci
      ? "ci-"
      : review?.demo
        ? "demo-"
        : review
          ? "review-"
          : "fixture-";
  const now = new Date(),
    leaseOwner = prefix + randomUUID();
  const job = await db.$transaction(async (tx) => {
    const eligible = {
      repositoryId,
      ...(issueKey || !schedules || !review?.ci ? { scheduleId: null } : {}),
      ...(review
        ? {
            userId: review.userId,
            repository: {
              is: {
                fullName: review.repository.fullName,
                allowedCategories: {
                  has: issueKey ? "SONAR" : review.ci ? "CI" : "HEALTH",
                },
                maxCostCents: null,
                ...(review.ci
                  ? {
                      defaultBranch: review.ci.branch,
                      ...(issueKey ? { sonarProjectKey: review.project } : {}),
                    }
                  : { sonarProjectKey: review.project }),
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
            currentStep: issueKey
              ? "Inspect pinned Sonar issue"
              : review?.ci
                ? "Inspect GitHub Actions run"
                : review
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
              : review.ci
                ? issueKey
                  ? "Authorized Sonar review started"
                  : "Authorized CI review started"
                : "Authorized health review started"
            : "Controlled fixture started",
      },
    });
    const schedule = row.scheduleId
      ? await tx.patrolSchedule.findUniqueOrThrow({
          where: { id: row.scheduleId },
          include: { repository: true },
        })
      : null;
    return {
      run,
      userId: row.userId,
      expiresAt: row.expiresAt,
      expectedRunUrl: row.expectedRunUrl,
      stale:
        schedule &&
        schedule.policyVersion !== schedule.repository.policyVersion,
    };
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
    AbortSignal.timeout(
      Math.min(
        review ? 240000 : 60000,
        job.expiresAt ? Math.max(1, +job.expiresAt - Date.now()) : 240000,
      ),
    ),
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
  }, 7500);
  let projecting = false;
  try {
    if (job.stale || (job.expiresAt && job.expiresAt <= new Date()))
      throw Error("Schedule expired or policy changed");
    if (job.run.retryCount > 3) throw Error("Recovery limit");
    if (review?.ci && issueKey) {
      const check = await readRun(review, combined);
      if (check.failed) throw Error("CI failure requires separate review");
      const snapshot = await sonar().snapshot(review.ci.branch, review.ci.base);
      const task = {
        ...sonarTask(review.project, issueKey, snapshot.issues),
        analysisId: snapshot.analysisId,
      };
      review = { ...review, checkedRun: check, task };
    } else if (review?.ci && job.run.status === "INVESTIGATING") {
      const check = await readRun(review, combined);
      if (job.expectedRunUrl && check.url !== job.expectedRunUrl)
        throw Error("Scheduled run changed");
      review = { ...review, checkedRun: check };
      if (!check.failed) {
        const completedAt = new Date();
        const message =
          "GitHub Actions passed on the approved commit. No repair needed.";
        await db.$transaction(async (tx) => {
          await tx.patrol.update({
            where: fence(),
            data: {
              status: "COMPLETED",
              completedAt,
              leaseOwner: null,
              leaseUntil: null,
            },
          });
          await tx.workflowExecution.update({
            where: { id },
            data: { status: "COMPLETED", completedAt, currentStep: message },
          });
          await tx.activityEvent.create({
            data: {
              patrolId,
              workflowExecutionId: id,
              agentName: "BatSignal",
              eventType: "run.completed",
              message,
            },
          });
          await tx.morningReport.create({
            data: {
              patrolId,
              userId: job.userId,
              incidentCount: 0,
              prCount: 0,
              summary: message,
              content: `${message}\n${check.url}`,
            },
          });
        });
        return true;
      }
    }
    await runWorkflow(
      root,
      id,
      async ({ checkpoint, omegaId, result }) => {
        projecting = true;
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
              : review.ci
                ? issueKey
                  ? "Generate Sonar repair"
                  : "Generate CI repair"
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
          if (review?.ci && !done && !repaired) {
            const detected = await tx.incident.create({
              data: {
                repositoryId,
                patrolId,
                ...(review.task
                  ? {
                      title: "Unused TypeScript import",
                      description: review.task.diagnostic,
                      source: "SONAR",
                      sourceKey: review.task.key,
                      ruleId: review.task.rule,
                      sourceFile: review.task.file,
                      sourceLine: review.task.line,
                      fingerprint: `sonar-${review.task.key}`,
                      severity: "LOW",
                      affectedFiles: [review.task.file],
                      rootCause: "Unused import reported by SonarQube",
                      repairPlan: { ...review.task },
                    }
                  : {
                      title: "GitHub Actions failed",
                      description:
                        "The approved push run failed. BatOps reproduced a failing check and is preparing a local candidate.",
                      fingerprint: `ci-${review.ci.base}`,
                      source: "CI",
                      sourceKey: review.ci.base,
                      severity: "HIGH",
                      affectedFiles: [],
                    }),
                status: "GENERATING_FIX",
              },
            });
            await tx.workflowExecution.update({
              where: { id },
              data: { incidentId: detected.id },
            });
          }
          if (review?.ci && !done && repaired && existing.incidentId)
            await tx.incident.update({
              where: { id: existing.incidentId },
              data: { status: "TESTING" },
            });
          const agentName = done
            ? "BatCore"
            : repaired
              ? "DarkKnight"
              : "BatSignal";
          await tx.stageEvidence.create({
            data: {
              workflowExecutionId: id,
              checkpointRef,
              agentName,
              step: currentStep,
              status,
              retryCount: existing.retryCount,
            },
          });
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
            const ci = result.ci;
            const summary = ci
              ? `${review.task ? "Sonar flagged an unused import on" : "GitHub Actions failed on"} ${ci.base}. Local build ${ci.build ? "passed" : "failed"}, tests ${ci.passed}/${ci.total} passed (previously ${ci.previous}), lint ${ci.lint ? "passed" : "failed"}. No changes published.`
              : "";
            if (review.ci && (!ci || !existing.incidentId))
              throw Error("Missing CI evidence");
            const incident =
              ci && existing.incidentId
                ? await tx.incident.update({
                    where: { id: existing.incidentId },
                    data: {
                      status: "NEEDS_REVIEW",
                      description: summary,
                      affectedFiles: ci.files,
                      repairPlan: {
                        ...(review.task
                          ? {
                              ...review.task,
                              explanation:
                                "Removed only the flagged type import. Resolution requires fresh analysis.",
                            }
                          : {}),
                        run: ci.url,
                        base: ci.base,
                        patch: ci.patch,
                      },
                    },
                  })
                : await tx.incident.create({
                    data: {
                      repositoryId,
                      patrolId,
                      title: review.demo
                        ? "[Demo] Health status regression"
                        : "Health status regression",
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
                ...(ci
                  ? {
                      baseSha: ci.base,
                      checks: {
                        create: [
                          {
                            phase: "BASELINE",
                            revision: ci.base,
                            total: ci.total,
                            passed: ci.previous,
                            testsOk: ci.baseline.test,
                            buildOk: ci.baseline.build,
                            lintOk: ci.baseline.lint,
                          },
                          {
                            phase: "CANDIDATE",
                            revision: result.revision,
                            total: ci.total,
                            passed: ci.passed,
                            testsOk: result.test,
                            buildOk: ci.build,
                            lintOk: ci.lint,
                          },
                        ],
                      },
                    }
                  : {}),
                patchSummary: ci ? summary : "Local health range candidate",
                changedFiles: ci?.files ?? ["src/health.ts"],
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
                content: ci
                  ? `# ${review.task ? "Sonar" : "CI"} review\n${ci.url}\n${summary}\nLocal candidate ${result.revision}\nChanged files: ${ci.files.join(", ")}\nSonar gate ${result.gate}. No PR performed.`
                  : `# ${review.demo ? "Controlled demo" : "Health review"}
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
        projecting = false;
      },
      combined,
      review,
    );
  } catch {
    if (signal.aborted || abort.signal.aborted) return true;
    if (projecting && !combined.aborted && job.run.retryCount < 3) {
      // The disk checkpoint is durable. Reclaim the same job after backoff
      // instead of replacing successful evidence with a database failure.
      await db.patrol.updateMany({
        where: fence(),
        data: {
          leaseUntil: new Date(Date.now() + 3000 * 2 ** job.run.retryCount),
        },
      });
      return true;
    }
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
      const run = await tx.workflowExecution.findUniqueOrThrow({
        where: { id },
      });
      const failure =
        issueKey && run.status === "INVESTIGATING"
          ? {
              title: "Sonar investigation stopped",
              description:
                "Check project, analysis revision, approved issue, passing push run and sandbox.",
            }
          : stoppedReview(
              run.status,
              !!review?.demo,
              combined.aborted,
              !!review?.ci,
            );
      const incident =
        review?.ci && run.incidentId
          ? await tx.incident.update({
              where: { id: run.incidentId },
              data: { ...failure, status: "NEEDS_REVIEW" },
            })
          : review
            ? await tx.incident.create({
                data: {
                  repositoryId,
                  patrolId,
                  ...failure,
                  fingerprint: "review-stopped",
                  severity: "HIGH",
                  status: "NEEDS_REVIEW",
                  affectedFiles: [],
                },
              })
            : null;
      if (incident)
        await tx.morningReport.create({
          data: {
            patrolId,
            userId: job.userId,
            incidentCount: 1,
            prCount: 0,
            summary: failure.title,
            content: `${failure.title}\n\n${failure.description}`,
          },
        });
      await tx.workflowExecution.update({
        where: { id },
        data: {
          incidentId: incident?.id,
          status: "NEEDS_REVIEW",
          completedAt: new Date(),
          currentStep: review ? failure.title : "Fixture stopped",
        },
      });
      await tx.activityEvent.create({
        data: {
          agentName: "BatCore",
          patrolId,
          workflowExecutionId: id,
          eventType: "run.failed",
          severity: "HIGH",
          message: review
            ? `${failure.title}. ${failure.description}`
            : "Fixture stopped. Inspect checkpoint and lease history.",
        },
      });
    });
  } finally {
    clearInterval(heartbeat);
  }
  return true;
}
