-- Time tracking (R5b): counted waiting time on results and time logged outside the cases.
ALTER TABLE "run_cases" ADD COLUMN "waiting_sec" INTEGER;
ALTER TABLE "run_case_results" ADD COLUMN "waiting_sec" INTEGER;

CREATE TYPE "time_entry_kind" AS ENUM ('setup', 'other');

CREATE TABLE "run_time_entries" (
    "id" SERIAL NOT NULL,
    "run_id" INTEGER NOT NULL,
    "user_id" INTEGER,
    "kind" "time_entry_kind" NOT NULL,
    "seconds" INTEGER NOT NULL,
    "note" TEXT,
    "worked_on" DATE NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "run_time_entries_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "run_time_entries_run_id_idx" ON "run_time_entries"("run_id");
CREATE INDEX "run_time_entries_user_id_worked_on_idx" ON "run_time_entries"("user_id", "worked_on");

ALTER TABLE "run_time_entries" ADD CONSTRAINT "run_time_entries_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "run_time_entries" ADD CONSTRAINT "run_time_entries_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
