import { database } from "@batops/database";
import { credentials, required } from "./access.js";
import { publishApprovedDraft } from "./approved-draft.js";
import { draftBroker } from "./broker.js";

async function main() {
  if (process.env.BATOPS_ENABLE_DRAFT_WRITER !== "true")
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
    const remote = await draftBroker({
      ...(await credentials()),
      repository: target.repository,
    });
    console.log(await publishApprovedDraft(db, target, remote));
  } finally {
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "Draft unconfirmed. Check approval, branch heads and remote operation before reconciling.",
  );
  process.exitCode = 1;
});
