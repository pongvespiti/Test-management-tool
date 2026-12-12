-- Device under test table of a test plan row ({ columns, rows }); null = generated from the runs.
ALTER TABLE "test_plan_rows" ADD COLUMN "device_table" JSONB;
ALTER TABLE "test_plan_rows" ADD COLUMN "device_table_by_id" INTEGER;
ALTER TABLE "test_plan_rows" ADD COLUMN "device_table_at" TIMESTAMPTZ(6);
ALTER TABLE "test_plan_rows" ADD CONSTRAINT "test_plan_rows_device_table_by_id_fkey"
  FOREIGN KEY ("device_table_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
