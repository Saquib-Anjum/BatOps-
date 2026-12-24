-- CreateEnum
CREATE TYPE "PublicationState" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'REVOKED');

-- AlterTable
ALTER TABLE "Repository" ADD COLUMN     "allowDrafts" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "allowedCategories" TEXT[] DEFAULT ARRAY['CI', 'HEALTH']::TEXT[],
ADD COLUMN     "attemptLimit" INTEGER NOT NULL DEFAULT 3,
ADD COLUMN     "maxCostCents" INTEGER,
ADD COLUMN     "policyVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "Incident" ADD COLUMN     "ruleId" TEXT,
ADD COLUMN     "source" TEXT,
ADD COLUMN     "sourceFile" TEXT,
ADD COLUMN     "sourceKey" TEXT,
ADD COLUMN     "sourceLine" INTEGER;

-- AlterTable
ALTER TABLE "RepairAttempt" ADD COLUMN     "baseSha" TEXT;

-- CreateTable
CREATE TABLE "StageEvidence" (
    "id" TEXT NOT NULL,
    "workflowExecutionId" TEXT NOT NULL,
    "checkpointRef" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "step" TEXT NOT NULL,
    "status" "State" NOT NULL,
    "retryCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StageEvidence_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CheckEvidence" (
    "attemptId" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "revision" TEXT NOT NULL,
    "total" INTEGER NOT NULL,
    "passed" INTEGER NOT NULL,
    "testsOk" BOOLEAN NOT NULL,
    "buildOk" BOOLEAN NOT NULL,
    "lintOk" BOOLEAN NOT NULL,

    CONSTRAINT "CheckEvidence_pkey" PRIMARY KEY ("attemptId","phase")
);

-- CreateTable
CREATE TABLE "PublicationIntent" (
    "id" TEXT NOT NULL,
    "attemptId" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "candidateSha" TEXT NOT NULL,
    "baseSha" TEXT NOT NULL,
    "branchName" TEXT NOT NULL,
    "policyVersion" INTEGER NOT NULL,
    "state" "PublicationState" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "decidedAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "PublicationIntent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RemoteOperation" (
    "intentId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),
    "remoteId" TEXT,

    CONSTRAINT "RemoteOperation_pkey" PRIMARY KEY ("intentId","kind")
);

-- CreateIndex
CREATE UNIQUE INDEX "StageEvidence_workflowExecutionId_checkpointRef_key" ON "StageEvidence"("workflowExecutionId", "checkpointRef");

-- CreateIndex
CREATE UNIQUE INDEX "PublicationIntent_attemptId_key" ON "PublicationIntent"("attemptId");

-- CreateIndex
CREATE UNIQUE INDEX "PublicationIntent_repositoryId_incidentId_candidateSha_key" ON "PublicationIntent"("repositoryId", "incidentId", "candidateSha");

-- CreateIndex
CREATE INDEX "Incident_repositoryId_source_sourceKey_resolvedAt_idx" ON "Incident"("repositoryId", "source", "sourceKey", "resolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Incident_patrolId_source_sourceKey_key" ON "Incident"("patrolId", "source", "sourceKey");

-- AddForeignKey
ALTER TABLE "StageEvidence" ADD CONSTRAINT "StageEvidence_workflowExecutionId_fkey" FOREIGN KEY ("workflowExecutionId") REFERENCES "WorkflowExecution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CheckEvidence" ADD CONSTRAINT "CheckEvidence_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "RepairAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicationIntent" ADD CONSTRAINT "PublicationIntent_attemptId_fkey" FOREIGN KEY ("attemptId") REFERENCES "RepairAttempt"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicationIntent" ADD CONSTRAINT "PublicationIntent_repositoryId_userId_fkey" FOREIGN KEY ("repositoryId", "userId") REFERENCES "Repository"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RemoteOperation" ADD CONSTRAINT "RemoteOperation_intentId_fkey" FOREIGN KEY ("intentId") REFERENCES "PublicationIntent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


ALTER TABLE "Repository" ALTER COLUMN "allowedCategories" SET NOT NULL,
  ADD CONSTRAINT "policy_limits" CHECK ("attemptLimit" BETWEEN 1 AND 3 AND "maxCostCents" >= 0);
ALTER TABLE "CheckEvidence" ADD CONSTRAINT "valid_check" CHECK (
  "phase" IN ('BASELINE', 'CANDIDATE') AND "revision" ~ '^[0-9a-f]{40}$'
  AND "total" > 0 AND "passed" BETWEEN 0 AND "total" AND (NOT "testsOk" OR "passed" = "total")
);
ALTER TABLE "PublicationIntent"
  ADD CONSTRAINT "publication_attempt" FOREIGN KEY ("attemptId","incidentId") REFERENCES "RepairAttempt"("id","incidentId"),
  ADD CONSTRAINT "publication_incident" FOREIGN KEY ("incidentId","repositoryId") REFERENCES "Incident"("id","repositoryId"),
  ADD CONSTRAINT "publication_revisions" CHECK ("candidateSha" ~ '^[0-9a-f]{40}$' AND "baseSha" ~ '^[0-9a-f]{40}$' AND "baseSha" <> "candidateSha");
ALTER TABLE "RemoteOperation" ADD CONSTRAINT "operation_kind" CHECK ("kind" IN ('BRANCH','DRAFT_PR'));
