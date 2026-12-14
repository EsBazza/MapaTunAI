-- Search: trigram indexes so "contains" matches (ILIKE '%word%') on project
-- names, contractors and categories don't read the whole table.
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateIndex
CREATE INDEX "Project_name_trgm_idx" ON "Project" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Project_contractorRaw_trgm_idx" ON "Project" USING GIN ("contractorRaw" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Project_category_trgm_idx" ON "Project" USING GIN ("category" gin_trgm_ops);

-- CreateIndex
CREATE INDEX "Contractor_name_trgm_idx" ON "Contractor" USING GIN ("name" gin_trgm_ops);
