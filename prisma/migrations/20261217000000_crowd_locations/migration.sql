-- Crowd-fixed locations (Phase 9): visitors' GPS spots and the public record of each automatic pin move. Additive.
-- CreateEnum
CREATE TYPE "ProposalStatus" AS ENUM ('ACTIVE', 'SUPERSEDED');

-- AlterEnum
ALTER TYPE "LocationQuality" ADD VALUE 'CROWD';

-- CreateTable
CREATE TABLE "LocationProposal" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracyM" DOUBLE PRECISION NOT NULL,
    "status" "ProposalStatus" NOT NULL DEFAULT 'ACTIVE',
    "originalPathname" TEXT NOT NULL,
    "publicPathname" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "exifTakenAt" TIMESTAMP(3),
    "exifLat" DOUBLE PRECISION,
    "exifLng" DOUBLE PRECISION,
    "fixId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LocationProposal_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LocationFix" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "people" INTEGER NOT NULL,
    "provinceId" TEXT,
    "regionId" TEXT,
    "cityPsgc" TEXT,
    "previous" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "supersededAt" TIMESTAMP(3),

    CONSTRAINT "LocationFix_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LocationProposal_reporterId_createdAt_idx" ON "LocationProposal"("reporterId", "createdAt");

-- CreateIndex
CREATE INDEX "LocationProposal_sha256_idx" ON "LocationProposal"("sha256");

-- CreateIndex
CREATE INDEX "LocationProposal_fixId_idx" ON "LocationProposal"("fixId");

-- CreateIndex
CREATE UNIQUE INDEX "LocationProposal_projectId_reporterId_key" ON "LocationProposal"("projectId", "reporterId");

-- CreateIndex
CREATE INDEX "LocationFix_projectId_createdAt_idx" ON "LocationFix"("projectId", "createdAt");

-- AddForeignKey
ALTER TABLE "LocationProposal" ADD CONSTRAINT "LocationProposal_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocationProposal" ADD CONSTRAINT "LocationProposal_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "Reporter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocationProposal" ADD CONSTRAINT "LocationProposal_fixId_fkey" FOREIGN KEY ("fixId") REFERENCES "LocationFix"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LocationFix" ADD CONSTRAINT "LocationFix_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

