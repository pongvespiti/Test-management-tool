-- How the test reports of a plan are cut: per run (sub-topic × configuration) or per suite (sub-topic,
-- a sheet per run). Existing plans keep one report per run.
CREATE TYPE "report_mode" AS ENUM ('per_run', 'per_suite');
ALTER TABLE "test_plans" ADD COLUMN "report_mode" "report_mode" NOT NULL DEFAULT 'per_run';
