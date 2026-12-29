-- A result taken back with Undo stays in the history, marked, and counts nowhere.
ALTER TABLE "run_case_results" ADD COLUMN "undone_at" TIMESTAMPTZ(6);
