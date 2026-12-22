import { setTimeout as delay } from "node:timers/promises";
import { database } from "@batops/database";
import { credentials, loadWorkerToken, required, sonar } from "./access.js";
import { consume } from "./queue.js";
import { reviewConfig } from "./review.js";

async function main() {
  const review =
    process.env.BATOPS_MODE === "review" ? reviewConfig() : undefined;
  if (
    process.env.BATOPS_MODE &&
    !["review", "fixture"].includes(process.env.BATOPS_MODE)
  )
    throw Error("Invalid mode");
  const url = required(
    review ? "BATOPS_REVIEW_DATABASE_URL" : "BATOPS_FIXTURE_DATABASE_URL",
  );
  const id = required(
    review ? "BATOPS_REVIEW_REPOSITORY_ID" : "BATOPS_FIXTURE_REPOSITORY_ID",
  );
  if (!url || !id || !/^([a-f0-9]{8}-([a-f0-9]{4}-){3}[a-f0-9]{12})$/i.test(id))
    throw Error("Missing fixture configuration");
  if (review) {
    await loadWorkerToken(process.cwd());
    await credentials();
    sonar();
  }
  const db = database(url);
  const stop = new AbortController();
  for (const event of ["SIGINT", "SIGTERM"] as const)
    process.once(event, () => stop.abort());
  try {
    console.log(
      review
        ? "Health review worker started"
        : "Controlled fixture worker started",
    );
    let failures = 0;
    while (!stop.signal.aborted) {
      try {
        await consume(db, id, "runs", stop.signal, review);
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
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Worker stopped. Check worker configuration and database availability.",
  );
  process.exitCode = 1;
});
