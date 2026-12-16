-- Leftovers from the reverted moderation console and the first version of the app. Nothing reads them:
-- - ModerationLog, CitizenReport.moderatedById/moderationNote: reports publish at once, with no moderation.
-- - AgencyAccount: agency logins were never built (the seeder wrote none).
-- - Politician, UnitPriceBenchmark: nothing ever filled or read them.
-- - SyncLog: the old seeder's log; imports are recorded in SyncRun.
-- - Project.avgRating/reviewCount: written on every report, never read (pages average the reports themselves).
-- DROP COLUMN does not rewrite "Project": Postgres only marks the columns dropped.

-- DropForeignKey
ALTER TABLE "ModerationLog" DROP CONSTRAINT "ModerationLog_reportId_fkey";

-- AlterTable
ALTER TABLE "Project" DROP COLUMN "avgRating",
DROP COLUMN "reviewCount";

-- AlterTable
ALTER TABLE "CitizenReport" DROP COLUMN "moderatedById",
DROP COLUMN "moderationNote";

-- DropTable
DROP TABLE "UnitPriceBenchmark";

-- DropTable
DROP TABLE "Politician";

-- DropTable
DROP TABLE "ModerationLog";

-- DropTable
DROP TABLE "SyncLog";

-- DropTable
DROP TABLE "AgencyAccount";
