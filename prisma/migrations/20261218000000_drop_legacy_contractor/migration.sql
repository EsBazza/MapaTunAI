-- The old Contractor table (and its connections) stopped being updated when contractor pages
-- moved to ContractorEntity; nothing reads them since the graph/connections routes were removed.

-- DropForeignKey
ALTER TABLE "ContractorConnection" DROP CONSTRAINT "ContractorConnection_contractorId_fkey";

-- DropTable
DROP TABLE "Contractor";

-- DropTable
DROP TABLE "ContractorConnection";

-- DropEnum
DROP TYPE "Confidence";

-- DropEnum
DROP TYPE "ConnectionType";

