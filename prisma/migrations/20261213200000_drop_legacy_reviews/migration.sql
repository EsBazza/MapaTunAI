-- Phase 6: the old Review / Comment / OtpCode system is replaced by CitizenReport.
-- Both databases had 0 rows in all three tables on 2026-12-13. Refuse to drop
-- anything if rows have appeared since, so no citizen data is lost by accident.
DO $$
BEGIN
  IF (SELECT count(*) FROM "Review") > 0 OR (SELECT count(*) FROM "Comment") > 0 THEN
    RAISE EXCEPTION 'Legacy Review/Comment rows exist; migrate them to CitizenReport before dropping.';
  END IF;
END $$;

-- DropForeignKey
ALTER TABLE "Review" DROP CONSTRAINT "Review_projectId_fkey";

-- DropForeignKey
ALTER TABLE "Comment" DROP CONSTRAINT "Comment_projectId_fkey";

-- DropTable
DROP TABLE "Review";

-- DropTable
DROP TABLE "Comment";

-- DropTable
DROP TABLE "OtpCode";

