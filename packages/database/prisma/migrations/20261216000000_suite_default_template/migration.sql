-- Suite default case template (PENDING A22): new cases in the suite start with this template.
-- Existing suites get `text`, so nothing changes for them; existing cases are never touched.
ALTER TABLE "suites" ADD COLUMN "default_template" "case_template" NOT NULL DEFAULT 'text';
