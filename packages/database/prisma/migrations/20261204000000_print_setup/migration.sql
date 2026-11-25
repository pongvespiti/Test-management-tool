-- Page setup of a printed test plan and its Excel export (see @tmt/shared printSetupSchema); null = defaults.
ALTER TABLE "test_plans" ADD COLUMN "print_setup" JSONB;
