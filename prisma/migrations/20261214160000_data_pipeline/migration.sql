-- CreateEnum
CREATE TYPE "SyncRunStatus" AS ENUM ('RUNNING', 'SUCCEEDED', 'FAILED');

-- CreateEnum
CREATE TYPE "SnapshotKind" AS ENUM ('NEW', 'CHANGED', 'MISSING', 'RETURNED');

-- CreateEnum
CREATE TYPE "AreaLevel" AS ENUM ('COUNTRY', 'REGION', 'PROVINCE', 'CITY');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "firstSeenAt" TIMESTAMP(3),
ADD COLUMN     "missingSince" TIMESTAMP(3),
ALTER COLUMN "startDate" DROP NOT NULL;

-- CreateTable
CREATE TABLE "SyncRun" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "status" "SyncRunStatus" NOT NULL DEFAULT 'RUNNING',
    "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "finishedAt" TIMESTAMP(3),
    "sourceTotal" INTEGER,
    "fetched" INTEGER NOT NULL DEFAULT 0,
    "inserted" INTEGER NOT NULL DEFAULT 0,
    "changed" INTEGER NOT NULL DEFAULT 0,
    "unchanged" INTEGER NOT NULL DEFAULT 0,
    "rejected" INTEGER NOT NULL DEFAULT 0,
    "missing" INTEGER NOT NULL DEFAULT 0,
    "baseline" BOOLEAN NOT NULL DEFAULT false,
    "error" TEXT,

    CONSTRAINT "SyncRun_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectSnapshot" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "syncRunId" TEXT NOT NULL,
    "kind" "SnapshotKind" NOT NULL,
    "status" TEXT NOT NULL,
    "progress" DOUBLE PRECISION NOT NULL,
    "amountPaid" DOUBLE PRECISION NOT NULL,
    "budgetPHP" DOUBLE PRECISION NOT NULL,
    "startDate" TIMESTAMP(3),
    "completionDate" TIMESTAMP(3),
    "flags" INTEGER NOT NULL,
    "changes" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProjectSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractorEntity" (
    "id" TEXT NOT NULL,
    "key" TEXT NOT NULL,
    "pcabId" TEXT,
    "name" TEXT NOT NULL,
    "normName" TEXT NOT NULL,
    "revoked" BOOLEAN NOT NULL DEFAULT false,
    "aliases" TEXT[],
    "totalContracts" INTEGER NOT NULL DEFAULT 0,
    "totalValuePHP" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgProgress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "terminatedCount" INTEGER NOT NULL DEFAULT 0,
    "neverStartedCount" INTEGER NOT NULL DEFAULT 0,
    "jointCount" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ContractorEntity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProjectContractor" (
    "projectId" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "ProjectContractor_pkey" PRIMARY KEY ("projectId","contractorId")
);

-- CreateTable
CREATE TABLE "AreaStats" (
    "level" "AreaLevel" NOT NULL,
    "areaId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "parentId" TEXT,
    "projects" INTEGER NOT NULL,
    "budgetPHP" DOUBLE PRECISION NOT NULL,
    "flagged" INTEGER NOT NULL,
    "neverStarted" INTEGER NOT NULL,
    "terminated" INTEGER NOT NULL,
    "completed" INTEGER NOT NULL,
    "ongoing" INTEGER NOT NULL,
    "exactPins" INTEGER NOT NULL,
    "byYear" JSONB NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AreaStats_pkey" PRIMARY KEY ("level","areaId")
);

-- CreateTable
CREATE TABLE "MapDataset" (
    "id" TEXT NOT NULL,
    "pointsUrl" TEXT NOT NULL,
    "namesBase" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "generatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MapDataset_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "SyncRun_startedAt_idx" ON "SyncRun"("startedAt");

-- CreateIndex
CREATE INDEX "ProjectSnapshot_projectId_createdAt_idx" ON "ProjectSnapshot"("projectId", "createdAt");

-- CreateIndex
CREATE INDEX "ProjectSnapshot_syncRunId_idx" ON "ProjectSnapshot"("syncRunId");

-- CreateIndex
CREATE INDEX "ProjectSnapshot_createdAt_idx" ON "ProjectSnapshot"("createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ContractorEntity_key_key" ON "ContractorEntity"("key");

-- CreateIndex
CREATE UNIQUE INDEX "ContractorEntity_pcabId_key" ON "ContractorEntity"("pcabId");

-- CreateIndex
CREATE INDEX "ContractorEntity_normName_idx" ON "ContractorEntity"("normName");

-- CreateIndex
CREATE INDEX "ContractorEntity_totalValuePHP_idx" ON "ContractorEntity"("totalValuePHP");

-- CreateIndex
CREATE INDEX "ContractorEntity_totalContracts_idx" ON "ContractorEntity"("totalContracts");

-- CreateIndex
CREATE INDEX "ContractorEntity_terminatedCount_idx" ON "ContractorEntity"("terminatedCount");

-- CreateIndex
CREATE INDEX "ProjectContractor_contractorId_idx" ON "ProjectContractor"("contractorId");

-- CreateIndex
CREATE INDEX "AreaStats_level_parentId_idx" ON "AreaStats"("level", "parentId");

-- CreateIndex
CREATE INDEX "MapDataset_generatedAt_idx" ON "MapDataset"("generatedAt");

-- AddForeignKey
ALTER TABLE "ProjectSnapshot" ADD CONSTRAINT "ProjectSnapshot_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectSnapshot" ADD CONSTRAINT "ProjectSnapshot_syncRunId_fkey" FOREIGN KEY ("syncRunId") REFERENCES "SyncRun"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectContractor" ADD CONSTRAINT "ProjectContractor_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectContractor" ADD CONSTRAINT "ProjectContractor_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "ContractorEntity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

