-- Case "Owner" (default = creator) and the "Boundary" case type.
ALTER TYPE "case_type" ADD VALUE 'Boundary';
ALTER TABLE "test_cases" ADD COLUMN "owner_id" INTEGER;
-- Existing cases belong to whoever created them.
UPDATE "test_cases" SET "owner_id" = "created_by_id" WHERE "created_by_id" IS NOT NULL;
CREATE INDEX "test_cases_suite_id_owner_id_idx" ON "test_cases"("suite_id", "owner_id");
ALTER TABLE "test_cases" ADD CONSTRAINT "test_cases_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
