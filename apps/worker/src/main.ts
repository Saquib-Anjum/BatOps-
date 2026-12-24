import { unlink } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { database } from "@batops/database";
import { credentials, loadWorkerToken, required, sonar } from "./access.js";
import { atomic } from "./omega.js";
import { consume } from "./queue.js";
import { reviewConfig } from "./review.js";
import { discover } from "./scheduler.js";

async function main() {
  const finding = process.env.BATOPS_MODE === "sonar";
  const ci = finding || process.env.BATOPS_MODE === "ci";
  const review =
    ci || process.env.BATOPS_MODE === "review" ? reviewConfig(ci) : undefined;
  if (
    process.env.BATOPS_MODE &&
    !["review", "ci", "fixture", "sonar"].includes(process.env.BATOPS_MODE)
  )
    throw Error("Invalid mode");
  const url = required(
    review ? "BATOPS_REVIEW_DATABASE_URL" : "BATOPS_FIXTURE_DATABASE_URL",
  );
  const id = required(
    review ? "BATOPS_REVIEW_REPOSITORY_ID" : "BATOPS_FIXTURE_REPOSITORY_ID",
  );
  if (!url || !id || !/^([a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(id))
    throw Error("Missing worker configuration");
  if (review && (!ci || finding)) {
    await loadWorkerToken(process.cwd());
    if (!finding) await credentials();
    sonar();
  }
  const db = database(url);
  const stop = new AbortController();
  for (const event of ["SIGINT", "SIGTERM"] as const)
    process.once(event, () => stop.abort());
  try {
    console.log(
      ci
        ? finding
          ? "Sonar review worker started"
          : "Public CI review worker started"
        : review
          ? "Health review worker started"
          : "Controlled fixture worker started",
    );
    let failures = 0;
    while (!stop.signal.aborted) {
      try {
        const schedules =
          process.env.BATOPS_ENABLE_SCHEDULES === "true" &&
          !!review?.ci &&
          !finding;
        const worked = await consume(
          db,
          id,
          "runs",
          stop.signal,
          review,
          schedules,
        );
        if (!worked && schedules && review && !stop.signal.aborted)
          await discover(db, id, review, stop.signal);
        if (!worked && review && !stop.signal.aborted) {
          const bound = await db.repository.findFirst({
            where: {
              id,
              userId: review.userId,
              fullName: review.repository.fullName,
              ...(review.ci
                ? {
                    defaultBranch: review.ci.branch,
                    ...(finding
                      ? {
                          sonarProjectKey: review.project,
                          allowedCategories: { has: "SONAR" },
                        }
                      : {}),
                  }
                : { sonarProjectKey: review.project }),
              OR: [
                { githubRepositoryId: null },
                { githubRepositoryId: String(review.repository.id) },
              ],
            },
            select: { fullName: true },
          });
          if (bound)
            await atomic("runs", "worker-status.json", {
              time: Date.now(),
              userId: review.userId,
              repositoryId: id,
              fullName: bound.fullName,
              mode: finding ? "sonar" : ci ? "ci" : "review",
            });
        }
        failures = 0;
      } catch {
        console.error("Worker queue unavailable");
        if (++failures >= 5) throw Error("Queue retry limit");
      }
      await delay(3000 * 2 ** failures, undefined, {
        signal: stop.signal,
      }).catch(() => undefined);
    }
  } finally {
    if (review) await unlink("runs/worker-status.json").catch(() => undefined);
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Worker stopped. Check worker configuration and database availability.",
  );
  process.exitCode = 1;
});
