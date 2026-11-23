-- A plan's own test plan table (topics and sub-topic rows) and the test report Doc No. of runs.
ALTER TYPE "attachment_entity_type" ADD VALUE 'plan_row_env';
ALTER TYPE "attachment_entity_type" ADD VALUE 'plan_row_device';
ALTER TABLE "test_runs" ADD COLUMN "report_doc_no" TEXT NOT NULL DEFAULT '';

CREATE TABLE "test_plan_topics" (
    "id" SERIAL NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "test_plan_topics_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "test_plan_topics_plan_id_idx" ON "test_plan_topics"("plan_id");
ALTER TABLE "test_plan_topics" ADD CONSTRAINT "test_plan_topics_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "test_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "test_plan_rows" (
    "id" SERIAL NOT NULL,
    "topic_id" INTEGER NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "sub_topic" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT '',
    "category" TEXT NOT NULL DEFAULT '',
    "environment" TEXT NOT NULL DEFAULT '',
    "device" TEXT NOT NULL DEFAULT '',
    "pic" TEXT NOT NULL DEFAULT '',
    "result" TEXT NOT NULL DEFAULT '',
    "doc_no" TEXT NOT NULL DEFAULT '',
    "remark" TEXT NOT NULL DEFAULT '',
    "not_tested" BOOLEAN NOT NULL DEFAULT false,
    "suite_ids" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "test_plan_rows_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "test_plan_rows_topic_id_idx" ON "test_plan_rows"("topic_id");
CREATE INDEX "test_plan_rows_plan_id_idx" ON "test_plan_rows"("plan_id");
ALTER TABLE "test_plan_rows" ADD CONSTRAINT "test_plan_rows_topic_id_fkey" FOREIGN KEY ("topic_id") REFERENCES "test_plan_topics"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "test_plan_rows" ADD CONSTRAINT "test_plan_rows_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "test_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "test_plan_rows" ADD CONSTRAINT "test_plan_rows_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
