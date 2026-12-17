-- CreateEnum
CREATE TYPE "State" AS ENUM ('DRAFT', 'QUEUED', 'MONITORING', 'INCIDENT_DETECTED', 'INVESTIGATING', 'GENERATING_FIX', 'TESTING', 'QUALITY_CHECK', 'CREATING_PR', 'COMPLETED', 'FAILED', 'PAUSED', 'NEEDS_REVIEW', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Severity" AS ENUM ('INFO', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL');

-- CreateTable
CREATE TABLE "Repository" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "githubRepositoryId" TEXT,
    "owner" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "defaultBranch" TEXT NOT NULL DEFAULT 'main',
    "healthCheckUrl" TEXT,
    "testCommand" TEXT NOT NULL DEFAULT 'pnpm test',
    "buildCommand" TEXT NOT NULL DEFAULT 'pnpm build',
    "sonarProjectKey" TEXT,
    "monitoringEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Repository_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Integration" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "secretRef" TEXT NOT NULL,
    "status" TEXT NOT NULL,

    CONSTRAINT "Integration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Patrol" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "status" "State" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "scheduledAt" TIMESTAMP(3),
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "durationMinutes" INTEGER NOT NULL,
    "monitoringInterval" INTEGER NOT NULL,
    "maxRepairAttempts" INTEGER NOT NULL,
    "leaseOwner" TEXT,
    "leaseUntil" TIMESTAMP(3),
    "heartbeatAt" TIMESTAMP(3),

    CONSTRAINT "Patrol_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Incident" (
    "id" TEXT NOT NULL,
    "patrolId" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "severity" "Severity" NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "status" "State" NOT NULL DEFAULT 'INCIDENT_DETECTED',
    "rootCause" TEXT,
    "affectedFiles" TEXT[],
    "repairPlan" JSONB,
    "detectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "Incident_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkflowExecution" (
    "id" TEXT NOT NULL,
    "patrolId" TEXT NOT NULL,
    "incidentId" TEXT,
    "externalWorkflowId" TEXT,
    "status" "State" NOT NULL DEFAULT 'QUEUED',
    "currentStep" TEXT,
    "retryCount" INTEGER NOT NULL DEFAULT 0,
    "checkpointRef" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "startedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "WorkflowExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgentExecution" (
    "id" TEXT NOT NULL,
    "workflowExecutionId" TEXT NOT NULL,
    "agentName" TEXT NOT NULL,
    "status" "State" NOT NULL,
    "sanitizedInput" JSONB,
    "sanitizedOutput" JSONB,
    "sanitizedError" TEXT,
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "AgentExecution_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityEvent" (
    "id" TEXT NOT NULL,
    "sequence" SERIAL NOT NULL,
    "patrolId" TEXT NOT NULL,
    "workflowExecutionId" TEXT,
    "agentName" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "severity" "Severity" NOT NULL DEFAULT 'INFO',
    "message" TEXT NOT NULL,
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityEvent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RepairAttempt" (
    "id" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "workflowExecutionId" TEXT NOT NULL,
    "attemptNumber" INTEGER NOT NULL,
    "branchName" TEXT NOT NULL,
    "commitSha" TEXT,
    "patchSummary" TEXT,
    "changedFiles" TEXT[],
    "testStatus" TEXT,
    "qualityGateStatus" TEXT,
    "status" "State" NOT NULL,

    CONSTRAINT "RepairAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PullRequest" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "incidentId" TEXT NOT NULL,
    "repairAttemptId" TEXT NOT NULL,
    "githubPullRequestId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PullRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "QualityReport" (
    "id" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "workflowExecutionId" TEXT NOT NULL,
    "commitSha" TEXT NOT NULL,
    "analysisId" TEXT NOT NULL,
    "qualityGateStatus" TEXT NOT NULL,
    "bugs" INTEGER,
    "vulnerabilities" INTEGER,
    "codeSmells" INTEGER,
    "coverage" DOUBLE PRECISION,
    "duplication" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "QualityReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MorningReport" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "patrolId" TEXT NOT NULL,
    "summary" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "incidentCount" INTEGER NOT NULL,
    "prCount" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MorningReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserSettings" (
    "userId" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "notificationPreferences" JSONB NOT NULL DEFAULT '{}',
    "defaultPatrolDuration" INTEGER NOT NULL DEFAULT 360,

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("userId")
);

-- CreateIndex
CREATE UNIQUE INDEX "Repository_userId_fullName_key" ON "Repository"("userId", "fullName");

-- CreateIndex
CREATE UNIQUE INDEX "Repository_userId_githubRepositoryId_key" ON "Repository"("userId", "githubRepositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Repository_id_userId_key" ON "Repository"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Integration_userId_provider_key" ON "Integration"("userId", "provider");

-- CreateIndex
CREATE INDEX "Patrol_userId_status_idx" ON "Patrol"("userId", "status");

-- CreateIndex
CREATE INDEX "Patrol_status_scheduledAt_idx" ON "Patrol"("status", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "Patrol_id_repositoryId_key" ON "Patrol"("id", "repositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Patrol_id_userId_key" ON "Patrol"("id", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Incident_patrolId_fingerprint_key" ON "Incident"("patrolId", "fingerprint");

-- CreateIndex
CREATE UNIQUE INDEX "Incident_id_patrolId_key" ON "Incident"("id", "patrolId");

-- CreateIndex
CREATE UNIQUE INDEX "Incident_id_repositoryId_key" ON "Incident"("id", "repositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowExecution_externalWorkflowId_key" ON "WorkflowExecution"("externalWorkflowId");

-- CreateIndex
CREATE INDEX "WorkflowExecution_patrolId_status_idx" ON "WorkflowExecution"("patrolId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "WorkflowExecution_id_patrolId_key" ON "WorkflowExecution"("id", "patrolId");

-- CreateIndex
CREATE INDEX "AgentExecution_workflowExecutionId_idx" ON "AgentExecution"("workflowExecutionId");

-- CreateIndex
CREATE UNIQUE INDEX "ActivityEvent_sequence_key" ON "ActivityEvent"("sequence");

-- CreateIndex
CREATE INDEX "ActivityEvent_patrolId_sequence_idx" ON "ActivityEvent"("patrolId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "RepairAttempt_incidentId_attemptNumber_key" ON "RepairAttempt"("incidentId", "attemptNumber");

-- CreateIndex
CREATE UNIQUE INDEX "RepairAttempt_id_incidentId_key" ON "RepairAttempt"("id", "incidentId");

-- CreateIndex
CREATE UNIQUE INDEX "PullRequest_repairAttemptId_key" ON "PullRequest"("repairAttemptId");

-- CreateIndex
CREATE UNIQUE INDEX "PullRequest_githubPullRequestId_key" ON "PullRequest"("githubPullRequestId");

-- CreateIndex
CREATE UNIQUE INDEX "PullRequest_repairAttemptId_incidentId_key" ON "PullRequest"("repairAttemptId", "incidentId");

-- CreateIndex
CREATE UNIQUE INDEX "QualityReport_analysisId_key" ON "QualityReport"("analysisId");

-- CreateIndex
CREATE INDEX "QualityReport_repositoryId_createdAt_idx" ON "QualityReport"("repositoryId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MorningReport_patrolId_key" ON "MorningReport"("patrolId");

-- CreateIndex
CREATE INDEX "MorningReport_userId_createdAt_idx" ON "MorningReport"("userId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "MorningReport_patrolId_userId_key" ON "MorningReport"("patrolId", "userId");

-- AddForeignKey
ALTER TABLE "Repository" ADD CONSTRAINT "Repository_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Integration" ADD CONSTRAINT "Integration_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patrol" ADD CONSTRAINT "Patrol_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Patrol" ADD CONSTRAINT "Patrol_repositoryId_userId_fkey" FOREIGN KEY ("repositoryId", "userId") REFERENCES "Repository"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Incident" ADD CONSTRAINT "Incident_patrolId_repositoryId_fkey" FOREIGN KEY ("patrolId", "repositoryId") REFERENCES "Patrol"("id", "repositoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowExecution" ADD CONSTRAINT "WorkflowExecution_patrolId_fkey" FOREIGN KEY ("patrolId") REFERENCES "Patrol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkflowExecution" ADD CONSTRAINT "WorkflowExecution_incidentId_patrolId_fkey" FOREIGN KEY ("incidentId", "patrolId") REFERENCES "Incident"("id", "patrolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AgentExecution" ADD CONSTRAINT "AgentExecution_workflowExecutionId_fkey" FOREIGN KEY ("workflowExecutionId") REFERENCES "WorkflowExecution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_patrolId_fkey" FOREIGN KEY ("patrolId") REFERENCES "Patrol"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityEvent" ADD CONSTRAINT "ActivityEvent_workflowExecutionId_patrolId_fkey" FOREIGN KEY ("workflowExecutionId", "patrolId") REFERENCES "WorkflowExecution"("id", "patrolId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairAttempt" ADD CONSTRAINT "RepairAttempt_incidentId_fkey" FOREIGN KEY ("incidentId") REFERENCES "Incident"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RepairAttempt" ADD CONSTRAINT "RepairAttempt_workflowExecutionId_fkey" FOREIGN KEY ("workflowExecutionId") REFERENCES "WorkflowExecution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PullRequest" ADD CONSTRAINT "PullRequest_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PullRequest" ADD CONSTRAINT "PullRequest_incidentId_repositoryId_fkey" FOREIGN KEY ("incidentId", "repositoryId") REFERENCES "Incident"("id", "repositoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PullRequest" ADD CONSTRAINT "PullRequest_repairAttemptId_incidentId_fkey" FOREIGN KEY ("repairAttemptId", "incidentId") REFERENCES "RepairAttempt"("id", "incidentId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityReport" ADD CONSTRAINT "QualityReport_repositoryId_fkey" FOREIGN KEY ("repositoryId") REFERENCES "Repository"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "QualityReport" ADD CONSTRAINT "QualityReport_workflowExecutionId_fkey" FOREIGN KEY ("workflowExecutionId") REFERENCES "WorkflowExecution"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MorningReport" ADD CONSTRAINT "MorningReport_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MorningReport" ADD CONSTRAINT "MorningReport_patrolId_userId_fkey" FOREIGN KEY ("patrolId", "userId") REFERENCES "Patrol"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
