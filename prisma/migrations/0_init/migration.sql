-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "ExtractionStatus" AS ENUM ('PENDING', 'PARSED', 'FAILED');

-- CreateEnum
CREATE TYPE "ConnectionType" AS ENUM ('NEWS_MENTION', 'SHARED_ADDRESS', 'CONGRESS_RECORD');

-- CreateEnum
CREATE TYPE "Confidence" AS ENUM ('REPORTED', 'UNCONFIRMED');

-- CreateTable
CREATE TABLE "Region" (
    "id" TEXT NOT NULL,
    "psgcCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "Region_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Province" (
    "id" TEXT NOT NULL,
    "psgcCode" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "regionId" TEXT NOT NULL,

    CONSTRAINT "Province_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Project" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provinceId" TEXT NOT NULL,
    "gpsLat" DOUBLE PRECISION NOT NULL,
    "gpsLng" DOUBLE PRECISION NOT NULL,
    "budgetPHP" DOUBLE PRECISION NOT NULL,
    "amountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "progress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "startDate" TIMESTAMP(3) NOT NULL,
    "completionDate" TIMESTAMP(3),
    "status" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "contractorRaw" TEXT NOT NULL,
    "sourceOfFunds" TEXT,
    "programName" TEXT,
    "infraYear" TEXT,
    "hasSatelliteImage" BOOLEAN NOT NULL DEFAULT false,
    "reportCount" INTEGER NOT NULL DEFAULT 0,
    "avgRating" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "flagStalled" BOOLEAN NOT NULL DEFAULT false,
    "flagNeverStarted" BOOLEAN NOT NULL DEFAULT false,
    "flagOverdue" BOOLEAN NOT NULL DEFAULT false,
    "flagPaymentPending" BOOLEAN NOT NULL DEFAULT false,
    "flagOverpaid" BOOLEAN NOT NULL DEFAULT false,
    "lastActivityAt" TIMESTAMP(3),
    "aiSummary" TEXT,
    "syncSource" TEXT,
    "isLive" BOOLEAN NOT NULL DEFAULT false,
    "livestreamUrl" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Project_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "rating" DOUBLE PRECISION NOT NULL,
    "progressRating" DOUBLE PRECISION,
    "qualityRating" DOUBLE PRECISION,
    "workersActive" BOOLEAN,
    "comment" TEXT NOT NULL,
    "photoUrl" TEXT,
    "phoneHash" TEXT NOT NULL,
    "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
    "userLat" DOUBLE PRECISION,
    "userLng" DOUBLE PRECISION,
    "distanceKm" DOUBLE PRECISION,
    "corroborations" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Comment" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "severity" TEXT NOT NULL,
    "rationale" TEXT NOT NULL,
    "phoneVerified" BOOLEAN NOT NULL DEFAULT false,
    "corroborationCount" INTEGER NOT NULL DEFAULT 0,
    "photoUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Comment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Contractor" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "totalContracts" INTEGER NOT NULL DEFAULT 0,
    "totalValuePHP" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "avgProgress" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "overdueCount" INTEGER NOT NULL DEFAULT 0,
    "terminatedCount" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "Contractor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractDocument" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sourcePdfUrl" TEXT NOT NULL,
    "contractAgreementUrl" TEXT,
    "noticeToProceedUrl" TEXT,
    "noticeOfAwardUrl" TEXT,
    "advertisementUrl" TEXT,
    "biddersJson" TEXT,
    "contractorLegalName" TEXT,
    "contractorAddress" TEXT,
    "authorizedOfficer" TEXT,
    "tinNumber" TEXT,
    "contractDurationDays" INTEGER,
    "extractionStatus" "ExtractionStatus" NOT NULL DEFAULT 'PENDING',
    "parsedAt" TIMESTAMP(3),

    CONSTRAINT "ContractDocument_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BillOfQuantity" (
    "id" TEXT NOT NULL,
    "contractDocId" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "unit" TEXT NOT NULL,
    "unitCostPhp" DOUBLE PRECISION NOT NULL,
    "totalPhp" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "BillOfQuantity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EngineerSignature" (
    "id" TEXT NOT NULL,
    "contractDocId" TEXT NOT NULL,
    "engineerName" TEXT NOT NULL,
    "engineerTitle" TEXT NOT NULL,
    "district" TEXT,

    CONSTRAINT "EngineerSignature_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ContractorConnection" (
    "id" TEXT NOT NULL,
    "contractorId" TEXT NOT NULL,
    "connectedName" TEXT NOT NULL,
    "connectionType" "ConnectionType" NOT NULL,
    "sourceUrl" TEXT NOT NULL,
    "sourceLabel" TEXT NOT NULL,
    "confidence" "Confidence" NOT NULL DEFAULT 'UNCONFIRMED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ContractorConnection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UnitPriceBenchmark" (
    "id" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "nationalAvgPhp" DOUBLE PRECISION NOT NULL,
    "regionalAvgPhp" DOUBLE PRECISION,
    "regionId" TEXT,
    "sampleCount" INTEGER NOT NULL,
    "lastComputedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UnitPriceBenchmark_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Politician" (
    "name" TEXT NOT NULL,
    "position" TEXT NOT NULL,
    "district" TEXT NOT NULL,
    "term" TEXT,

    CONSTRAINT "Politician_pkey" PRIMARY KEY ("name")
);

-- CreateTable
CREATE TABLE "OtpCode" (
    "id" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "projectId" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "used" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OtpCode_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SyncLog" (
    "id" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "count" INTEGER NOT NULL,
    "success" BOOLEAN NOT NULL,
    "error" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SyncLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AgencyAccount" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "agencyName" TEXT NOT NULL DEFAULT 'DPWH',
    "role" TEXT NOT NULL DEFAULT 'OFFICIAL',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AgencyAccount_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NewsArticle" (
    "id" TEXT NOT NULL,
    "projectId" TEXT,
    "contractorName" TEXT,
    "location" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "publishedAt" TIMESTAMP(3) NOT NULL,
    "relevanceScore" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "aiIngested" BOOLEAN NOT NULL DEFAULT false,
    "aiSummary" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NewsArticle_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Region_psgcCode_key" ON "Region"("psgcCode");

-- CreateIndex
CREATE UNIQUE INDEX "Region_name_key" ON "Region"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Province_psgcCode_key" ON "Province"("psgcCode");

-- CreateIndex
CREATE UNIQUE INDEX "Province_name_regionId_key" ON "Province"("name", "regionId");

-- CreateIndex
CREATE INDEX "Project_provinceId_idx" ON "Project"("provinceId");

-- CreateIndex
CREATE INDEX "Project_gpsLat_gpsLng_idx" ON "Project"("gpsLat", "gpsLng");

-- CreateIndex
CREATE INDEX "Project_status_idx" ON "Project"("status");

-- CreateIndex
CREATE INDEX "Project_category_idx" ON "Project"("category");

-- CreateIndex
CREATE INDEX "Project_budgetPHP_idx" ON "Project"("budgetPHP");

-- CreateIndex
CREATE INDEX "Project_flagOverdue_flagOverpaid_flagStalled_flagNeverStart_idx" ON "Project"("flagOverdue", "flagOverpaid", "flagStalled", "flagNeverStarted");

-- CreateIndex
CREATE INDEX "Review_projectId_idx" ON "Review"("projectId");

-- CreateIndex
CREATE INDEX "Review_rating_idx" ON "Review"("rating");

-- CreateIndex
CREATE UNIQUE INDEX "Review_projectId_phoneHash_key" ON "Review"("projectId", "phoneHash");

-- CreateIndex
CREATE UNIQUE INDEX "Contractor_name_key" ON "Contractor"("name");

-- CreateIndex
CREATE UNIQUE INDEX "ContractDocument_projectId_key" ON "ContractDocument"("projectId");

-- CreateIndex
CREATE INDEX "ContractDocument_extractionStatus_idx" ON "ContractDocument"("extractionStatus");

-- CreateIndex
CREATE INDEX "BillOfQuantity_itemCode_idx" ON "BillOfQuantity"("itemCode");

-- CreateIndex
CREATE INDEX "BillOfQuantity_contractDocId_idx" ON "BillOfQuantity"("contractDocId");

-- CreateIndex
CREATE UNIQUE INDEX "EngineerSignature_contractDocId_key" ON "EngineerSignature"("contractDocId");

-- CreateIndex
CREATE INDEX "EngineerSignature_engineerName_idx" ON "EngineerSignature"("engineerName");

-- CreateIndex
CREATE INDEX "ContractorConnection_contractorId_idx" ON "ContractorConnection"("contractorId");

-- CreateIndex
CREATE INDEX "ContractorConnection_connectedName_idx" ON "ContractorConnection"("connectedName");

-- CreateIndex
CREATE INDEX "UnitPriceBenchmark_itemCode_idx" ON "UnitPriceBenchmark"("itemCode");

-- CreateIndex
CREATE UNIQUE INDEX "UnitPriceBenchmark_itemCode_regionId_key" ON "UnitPriceBenchmark"("itemCode", "regionId");

-- CreateIndex
CREATE INDEX "OtpCode_phone_code_idx" ON "OtpCode"("phone", "code");

-- CreateIndex
CREATE INDEX "OtpCode_phone_projectId_idx" ON "OtpCode"("phone", "projectId");

-- CreateIndex
CREATE UNIQUE INDEX "AgencyAccount_email_key" ON "AgencyAccount"("email");

-- CreateIndex
CREATE UNIQUE INDEX "NewsArticle_url_key" ON "NewsArticle"("url");

-- CreateIndex
CREATE INDEX "NewsArticle_projectId_idx" ON "NewsArticle"("projectId");

-- CreateIndex
CREATE INDEX "NewsArticle_location_idx" ON "NewsArticle"("location");

-- CreateIndex
CREATE INDEX "NewsArticle_contractorName_idx" ON "NewsArticle"("contractorName");

-- CreateIndex
CREATE INDEX "NewsArticle_publishedAt_idx" ON "NewsArticle"("publishedAt");

-- AddForeignKey
ALTER TABLE "Province" ADD CONSTRAINT "Province_regionId_fkey" FOREIGN KEY ("regionId") REFERENCES "Region"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "Province"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Comment" ADD CONSTRAINT "Comment_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractDocument" ADD CONSTRAINT "ContractDocument_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BillOfQuantity" ADD CONSTRAINT "BillOfQuantity_contractDocId_fkey" FOREIGN KEY ("contractDocId") REFERENCES "ContractDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EngineerSignature" ADD CONSTRAINT "EngineerSignature_contractDocId_fkey" FOREIGN KEY ("contractDocId") REFERENCES "ContractDocument"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ContractorConnection" ADD CONSTRAINT "ContractorConnection_contractorId_fkey" FOREIGN KEY ("contractorId") REFERENCES "Contractor"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NewsArticle" ADD CONSTRAINT "NewsArticle_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

