import { setTimeout as delay } from "node:timers/promises";
import { database } from "@batops/database";
import { credentials, required } from "./access.js";
import { observeDraft } from "./approved-draft.js";
import { checkReader } from "./broker.js";

async function main() {
  if (process.env.BATOPS_ENABLE_CHECK_READER !== "true")
    throw Error("Disabled");
  const target = {
    intentId: required("BATOPS_PUBLICATION_INTENT_ID"),
    repositoryId: required("BATOPS_REVIEW_REPOSITORY_ID"),
    userId: required("BATOPS_REVIEW_OWNER_ID"),
    repository: {
      id: Number(required("BATOPS_REVIEW_GITHUB_ID")),
      fullName: required("BATOPS_REVIEW_FULL_NAME").toLowerCase(),
    },
  };
  const db = database(required("BATOPS_REVIEW_DATABASE_URL"));
  try {
    const remote = await checkReader(
      {
        ...(await credentials()),
        repository: target.repository,
      },
      required("BATOPS_REQUIRED_CHECKS"),
    );
    for (const seconds of [0, 15, 30, 60]) {
      if (seconds) await delay(seconds * 1000);
      const status = await observeDraft(db, target, remote);
      console.log(status);
      if (status === "PASSED") return;
      if (status === "FAILED") break;
    }
    process.exitCode = 2;
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Checks unavailable. Verify approval, draft and GitHub access.",
  );
  process.exitCode = 1;
});
