-- AlterTable
ALTER TABLE "Patrol" ADD COLUMN     "discoveryKey" TEXT,
ADD COLUMN     "expectedRunUrl" TEXT,
ADD COLUMN     "expiresAt" TIMESTAMP(3),
ADD COLUMN     "scheduleId" TEXT;

-- CreateTable
CREATE TABLE "PatrolSchedule" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "repositoryId" TEXT NOT NULL,
    "policyVersion" INTEGER NOT NULL,
    "timezone" TEXT NOT NULL,
    "minuteOfDay" INTEGER,
    "intervalMinutes" INTEGER,
    "nextAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3) NOT NULL,
    "stoppedAt" TIMESTAMP(3),
    "remainingChecks" INTEGER NOT NULL,
    "remainingRepairs" INTEGER NOT NULL,
    "failures" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "PatrolSchedule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Discovery" (
    "scheduleId" TEXT NOT NULL,
    "slot" TIMESTAMP(3) NOT NULL,
    "observedAt" TIMESTAMP(3) NOT NULL,
    "outcome" TEXT NOT NULL,
    "runUrl" TEXT,
    "patrolId" TEXT,

    CONSTRAINT "Discovery_pkey" PRIMARY KEY ("scheduleId","slot")
);

-- CreateIndex
CREATE INDEX "PatrolSchedule_repositoryId_stoppedAt_nextAt_idx" ON "PatrolSchedule"("repositoryId", "stoppedAt", "nextAt");

-- CreateIndex
CREATE UNIQUE INDEX "PatrolSchedule_id_repositoryId_key" ON "PatrolSchedule"("id", "repositoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Patrol_discoveryKey_key" ON "Patrol"("discoveryKey");

-- AddForeignKey
ALTER TABLE "Patrol" ADD CONSTRAINT "Patrol_scheduleId_repositoryId_fkey" FOREIGN KEY ("scheduleId", "repositoryId") REFERENCES "PatrolSchedule"("id", "repositoryId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatrolSchedule" ADD CONSTRAINT "PatrolSchedule_repositoryId_userId_fkey" FOREIGN KEY ("repositoryId", "userId") REFERENCES "Repository"("id", "userId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Discovery" ADD CONSTRAINT "Discovery_scheduleId_fkey" FOREIGN KEY ("scheduleId") REFERENCES "PatrolSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


CREATE UNIQUE INDEX "one_active_schedule" ON "PatrolSchedule" ("repositoryId") WHERE "stoppedAt" IS NULL;
ALTER TABLE "PatrolSchedule" ADD CONSTRAINT "schedule_limits" CHECK (
 ("minuteOfDay" IS NULL) <> ("intervalMinutes" IS NULL)
 AND "minuteOfDay" BETWEEN 0 AND 1439 AND "intervalMinutes" BETWEEN 1 AND 1440
 AND "remainingChecks" BETWEEN 0 AND 1440 AND "remainingRepairs" BETWEEN 0 AND 3
);
