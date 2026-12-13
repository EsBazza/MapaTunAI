-- CreateEnum
CREATE TYPE "ReportKind" AS ENUM ('PROBLEM', 'CHECK');

-- CreateEnum
CREATE TYPE "ReportStatus" AS ENUM ('PENDING', 'PUBLISHED', 'HIDDEN', 'REJECTED');

-- CreateEnum
CREATE TYPE "ReportVerification" AS ENUM ('VERIFIED', 'LEGACY_VERIFIED', 'LEGACY_UNVERIFIED');

-- CreateTable
CREATE TABLE "Reporter" (
    "id" TEXT NOT NULL,
    "phoneHmac" TEXT NOT NULL,
    "verifiedAt" TIMESTAMP(3) NOT NULL,
    "blockedAt" TIMESTAMP(3),
    "blockedReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Reporter_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OtpChallenge" (
    "id" TEXT NOT NULL,
    "phoneHmac" TEXT NOT NULL,
    "codeHmac" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CitizenReport" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "reporterId" TEXT,
    "kind" "ReportKind" NOT NULL,
    "issueTypes" TEXT[],
    "rating" INTEGER,
    "progressEstimate" INTEGER,
    "workersSeen" BOOLEAN,
    "comment" TEXT NOT NULL,
    "userLat" DOUBLE PRECISION,
    "userLng" DOUBLE PRECISION,
    "distanceKm" DOUBLE PRECISION,
    "verification" "ReportVerification" NOT NULL,
    "status" "ReportStatus" NOT NULL DEFAULT 'PENDING',
    "aiSeverity" TEXT,
    "aiRationale" TEXT,
    "aiFlags" TEXT[],
    "aiTriagedAt" TIMESTAMP(3),
    "previousReportId" TEXT,
    "corroborationCount" INTEGER NOT NULL DEFAULT 0,
    "legacyCorroborations" INTEGER NOT NULL DEFAULT 0,
    "moderationNote" TEXT,
    "moderatedById" TEXT,
    "publishedAt" TIMESTAMP(3),
    "legacySource" TEXT,
    "legacyId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CitizenReport_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ReportPhoto" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "originalPathname" TEXT NOT NULL,
    "publicPathname" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "exifTakenAt" TIMESTAMP(3),
    "exifLat" DOUBLE PRECISION,
    "exifLng" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ReportPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Corroboration" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "reporterId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Corroboration_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ModerationLog" (
    "id" TEXT NOT NULL,
    "reportId" TEXT NOT NULL,
    "moderatorId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ModerationLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Reporter_phoneHmac_key" ON "Reporter"("phoneHmac");

-- CreateIndex
CREATE INDEX "OtpChallenge_phoneHmac_createdAt_idx" ON "OtpChallenge"("phoneHmac", "createdAt");

-- CreateIndex
CREATE INDEX "CitizenReport_projectId_status_createdAt_idx" ON "CitizenReport"("projectId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "CitizenReport_status_aiSeverity_createdAt_idx" ON "CitizenReport"("status", "aiSeverity", "createdAt");

-- CreateIndex
CREATE INDEX "CitizenReport_reporterId_projectId_createdAt_idx" ON "CitizenReport"("reporterId", "projectId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "CitizenReport_legacySource_legacyId_key" ON "CitizenReport"("legacySource", "legacyId");

-- CreateIndex
CREATE INDEX "ReportPhoto_sha256_idx" ON "ReportPhoto"("sha256");

-- CreateIndex
CREATE UNIQUE INDEX "ReportPhoto_reportId_position_key" ON "ReportPhoto"("reportId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Corroboration_reportId_reporterId_key" ON "Corroboration"("reportId", "reporterId");

-- CreateIndex
CREATE INDEX "ModerationLog_reportId_createdAt_idx" ON "ModerationLog"("reportId", "createdAt");

-- AddForeignKey
ALTER TABLE "CitizenReport" ADD CONSTRAINT "CitizenReport_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CitizenReport" ADD CONSTRAINT "CitizenReport_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "Reporter"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CitizenReport" ADD CONSTRAINT "CitizenReport_previousReportId_fkey" FOREIGN KEY ("previousReportId") REFERENCES "CitizenReport"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ReportPhoto" ADD CONSTRAINT "ReportPhoto_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "CitizenReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Corroboration" ADD CONSTRAINT "Corroboration_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "CitizenReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Corroboration" ADD CONSTRAINT "Corroboration_reporterId_fkey" FOREIGN KEY ("reporterId") REFERENCES "Reporter"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ModerationLog" ADD CONSTRAINT "ModerationLog_reportId_fkey" FOREIGN KEY ("reportId") REFERENCES "CitizenReport"("id") ON DELETE CASCADE ON UPDATE CASCADE;

