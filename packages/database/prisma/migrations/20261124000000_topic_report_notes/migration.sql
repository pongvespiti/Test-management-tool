-- Texts of a topic summary report (purpose, method, criteria, scope, remarks) per plan and topic.
CREATE TABLE "topic_report_notes" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "topic_key" TEXT NOT NULL,
    "purpose" TEXT NOT NULL DEFAULT '',
    "method" TEXT NOT NULL DEFAULT '',
    "criteria" TEXT NOT NULL DEFAULT '',
    "scope" TEXT NOT NULL DEFAULT '',
    "remarks" TEXT NOT NULL DEFAULT '',
    "updated_by_id" INTEGER,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "topic_report_notes_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "topic_report_notes_plan_id_topic_key_key" ON "topic_report_notes"("plan_id", "topic_key");
CREATE INDEX "topic_report_notes_project_id_topic_key_idx" ON "topic_report_notes"("project_id", "topic_key");

ALTER TABLE "topic_report_notes" ADD CONSTRAINT "topic_report_notes_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "topic_report_notes" ADD CONSTRAINT "topic_report_notes_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "test_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "topic_report_notes" ADD CONSTRAINT "topic_report_notes_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
