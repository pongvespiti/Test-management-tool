-- Document number of a topic's test report (listed in the test plan form).
ALTER TABLE "topic_report_notes" ADD COLUMN "doc_no" TEXT NOT NULL DEFAULT '';
