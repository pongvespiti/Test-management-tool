-- Defect logged from an NG step: which step, and which role a copied picture plays.
ALTER TABLE "defect_links" ADD COLUMN "source_step_index" INTEGER;
ALTER TABLE "defect_links" ADD CONSTRAINT "defect_links_source_step_index_check" CHECK ("source_step_index" IS NULL OR "source_step_index" >= 0);
ALTER TABLE "attachments" ADD COLUMN "role" TEXT;
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_role_check" CHECK ("role" IS NULL OR "role" IN ('expected_screen', 'actual_screen'));
