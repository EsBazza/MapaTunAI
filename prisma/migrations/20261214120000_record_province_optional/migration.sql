-- DropForeignKey
ALTER TABLE "Project" DROP CONSTRAINT "Project_provinceId_fkey";

-- AlterTable
ALTER TABLE "Project" ALTER COLUMN "provinceId" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_provinceId_fkey" FOREIGN KEY ("provinceId") REFERENCES "Province"("id") ON DELETE SET NULL ON UPDATE CASCADE;

