-- Make / Check / Approve with signatures, and the reviewed marks of test plan rows.
ALTER TYPE "review_status" ADD VALUE 'submitted';
ALTER TYPE "review_status" ADD VALUE 'checked';
ALTER TABLE "users" ADD COLUMN "signature" BYTEA;
ALTER TABLE "report_reviews" ADD COLUMN "made_by_id" INTEGER, ADD COLUMN "made_at" TIMESTAMPTZ(6), ADD COLUMN "made_signature" BYTEA,
  ADD COLUMN "checked_by_id" INTEGER, ADD COLUMN "checked_at" TIMESTAMPTZ(6), ADD COLUMN "checked_signature" BYTEA,
  ADD COLUMN "approved_signature" BYTEA, ADD COLUMN "approved_for_id" INTEGER;
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_made_by_id_fkey" FOREIGN KEY ("made_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_checked_by_id_fkey" FOREIGN KEY ("checked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_approved_for_id_fkey" FOREIGN KEY ("approved_for_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "test_plan_rows" ADD COLUMN "lead_reviewed_by_id" INTEGER, ADD COLUMN "lead_reviewed_at" TIMESTAMPTZ(6),
  ADD COLUMN "manager_reviewed_by_id" INTEGER, ADD COLUMN "manager_reviewed_at" TIMESTAMPTZ(6);
ALTER TABLE "test_plan_rows" ADD CONSTRAINT "test_plan_rows_lead_reviewed_by_id_fkey" FOREIGN KEY ("lead_reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "test_plan_rows" ADD CONSTRAINT "test_plan_rows_manager_reviewed_by_id_fkey" FOREIGN KEY ("manager_reviewed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
-- Comments anchored to a cell of the test plan table.
ALTER TABLE "comments" ADD COLUMN "anchor" TEXT;
