-- CreateEnum
CREATE TYPE "LocationQuality" AS ENUM ('GPS', 'GPS_NEAR', 'RECORD', 'OFFICE', 'REGION_ONLY', 'UNKNOWN', 'MANUAL');

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "implementingOffice" TEXT,
ADD COLUMN     "locationQuality" "LocationQuality" NOT NULL DEFAULT 'UNKNOWN',
ADD COLUMN     "locationResolvedAt" TIMESTAMP(3),
ADD COLUMN     "resolvedCityPsgc" TEXT,
ADD COLUMN     "resolvedProvinceId" TEXT,
ADD COLUMN     "resolvedRegionId" TEXT;

-- CreateIndex
CREATE INDEX "Project_resolvedProvinceId_idx" ON "Project"("resolvedProvinceId");

-- CreateIndex
CREATE INDEX "Project_resolvedRegionId_idx" ON "Project"("resolvedRegionId");

-- CreateIndex
CREATE INDEX "Project_locationQuality_idx" ON "Project"("locationQuality");

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_resolvedProvinceId_fkey" FOREIGN KEY ("resolvedProvinceId") REFERENCES "Province"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_resolvedRegionId_fkey" FOREIGN KEY ("resolvedRegionId") REFERENCES "Region"("id") ON DELETE SET NULL ON UPDATE CASCADE;

