import type { database } from "@batops/database";
import { nextDaily } from "../../../packages/shared/src/nextDaily.js";
import { readRun } from "./ci-review.js";
import type { Review } from "./review.js";

export function backoff(failures: number) {
  return Math.min(900000, 60000 * 2 ** Math.max(0, failures - 1));
}

// The timer only admits new patrols. Omega owns all execution and recovery.
export async function discover(
  db: ReturnType<typeof database>,
  repositoryId: string,
  review: Review,
  signal: AbortSignal,
  probe = readRun,
  clock = () => new Date(),
) {
  const ci = review.ci;
  if (!ci || review.demo) return false;
  const now = clock();
  const schedule = await db.patrolSchedule.findFirst({
    where: {
      repositoryId,
      userId: review.userId,
      stoppedAt: null,
      nextAt: { lte: now },
      repository: {
        fullName: review.repository.fullName,
        defaultBranch: ci.branch,
        OR: [
          { githubRepositoryId: null },
          { githubRepositoryId: String(review.repository.id) },
        ],
      },
    },
    include: { repository: true },
  });
  if (!schedule) return false;
  const { repository, policyVersion, id, nextAt: slot, endsAt } = schedule;
  const current = { id, stoppedAt: null, nextAt: slot };
  const allowed =
    repository.policyVersion === policyVersion &&
    repository.maxCostCents === null &&
    repository.allowedCategories.includes("CI");
  let run: Awaited<ReturnType<typeof readRun>> | undefined;
  if (allowed && now < endsAt) {
    try {
      run = await probe(
        review,
        AbortSignal.any([
          signal,
          AbortSignal.timeout(Math.min(+endsAt - +now, 40000)),
        ]),
      );
    } catch {
      signal.throwIfAborted();
    }
  }
  signal.throwIfAborted();
  const observedAt = clock();
  const failures = run ? 0 : schedule.failures + 1;
  const nextAt =
    schedule.minuteOfDay !== null && run
      ? nextDaily(observedAt, schedule.timezone, schedule.minuteOfDay)
      : new Date(
          +observedAt +
            (run ? (schedule.intervalMinutes ?? 1) * 60000 : backoff(failures)),
        );
  return db.$transaction(async (tx) => {
    // A cancelled or concurrently advanced slot cannot enqueue a second patrol.
    const claimed = await tx.patrolSchedule.updateMany({
      where: current,
      data: { nextAt },
    });
    if (!claimed.count) return false;
    const valid =
      allowed &&
      (await tx.repository.findFirst({
        where: { id: repositoryId, userId: review.userId, policyVersion },
      }));
    let outcome = !valid
      ? "POLICY_CHANGED"
      : observedAt >= endsAt
        ? "EXPIRED"
        : !run
          ? "UNAVAILABLE"
          : run.failed
            ? "DUPLICATE"
            : "HEALTHY";
    let patrolId: string | null = null;
    if (run?.failed && outcome === "DUPLICATE") {
      const discoveryKey = `${repositoryId}:${ci.base}:${run.url}`;
      const [patrol] = await tx.patrol.createManyAndReturn({
        skipDuplicates: true,
        data: [
          {
            repositoryId,
            userId: review.userId,
            scheduleId: id,
            expectedRunUrl: run.url,
            discoveryKey,
            expiresAt: endsAt,
            scheduledAt: observedAt,
            status: "QUEUED",
            durationMinutes: Math.max(
              1,
              Math.ceil((+endsAt - +observedAt) / 60000),
            ),
            monitoringInterval: (schedule.intervalMinutes ?? 1440) * 60,
            maxRepairAttempts: 1,
          },
        ],
      });
      if (patrol) {
        patrolId = patrol.id;
        outcome = "QUEUED";
        await tx.activityEvent.create({
          data: {
            patrolId,
            agentName: "BatSignal",
            eventType: "QUEUED",
            message:
              "Scheduled discovery found a failing push. Rechecking before repair.",
          },
        });
      }
    }
    const remainingRepairs = schedule.remainingRepairs - (patrolId ? 1 : 0);
    const remainingChecks = schedule.remainingChecks - 1;
    const stop =
      !valid ||
      nextAt >= endsAt ||
      failures >= 3 ||
      !remainingChecks ||
      !remainingRepairs;
    await tx.patrolSchedule.update({
      where: { id },
      data: {
        remainingRepairs,
        remainingChecks,
        failures,
        stoppedAt: stop ? observedAt : null,
      },
    });
    await tx.discovery.create({
      data: {
        scheduleId: id,
        slot,
        observedAt,
        outcome,
        runUrl: run?.url ?? null,
        patrolId,
      },
    });
    return true;
  });
}
