-- Values typed over the generated ones in the test plan form / test report of a topic.
ALTER TABLE "topic_report_notes" ADD COLUMN "devices" TEXT NOT NULL DEFAULT '';
ALTER TABLE "topic_report_notes" ADD COLUMN "pic" TEXT NOT NULL DEFAULT '';
ALTER TABLE "topic_report_notes" ADD COLUMN "result" TEXT NOT NULL DEFAULT '';
ALTER TABLE "topic_report_notes" ADD COLUMN "plan_remark" TEXT NOT NULL DEFAULT '';
