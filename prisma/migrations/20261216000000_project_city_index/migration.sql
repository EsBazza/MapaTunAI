-- City and town report cards (/areas/…/[city]) and search by city filter on the saved city.
CREATE INDEX IF NOT EXISTS "Project_resolvedCityPsgc_idx" ON "Project"("resolvedCityPsgc");
