-- Review of test reports and of the test plan document: status, approver, change after approval.
CREATE TYPE "review_status" AS ENUM ('draft', 'approved');
ALTER TYPE "comment_entity_type" ADD VALUE 'topic_report';
ALTER TYPE "notification_kind" ADD VALUE 'report_comment';
ALTER TYPE "notification_kind" ADD VALUE 'report_approved';
ALTER TYPE "notification_kind" ADD VALUE 'report_changed';

CREATE TABLE "report_reviews" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "plan_id" INTEGER NOT NULL,
    "topic" TEXT NOT NULL,
    "topic_key" TEXT NOT NULL,
    "status" "review_status" NOT NULL DEFAULT 'draft',
    "approved_by_id" INTEGER,
    "approved_at" TIMESTAMPTZ(6),
    "changed_after_approval_at" TIMESTAMPTZ(6),
    "changed_by_id" INTEGER,
    "change_note" TEXT NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,
    CONSTRAINT "report_reviews_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "report_reviews_plan_id_topic_key_key" ON "report_reviews"("plan_id", "topic_key");
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "test_plans"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_approved_by_id_fkey" FOREIGN KEY ("approved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "report_reviews" ADD CONSTRAINT "report_reviews_changed_by_id_fkey" FOREIGN KEY ("changed_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "comments" ADD COLUMN "parent_id" INTEGER;
ALTER TABLE "comments" ADD COLUMN "resolved_at" TIMESTAMPTZ(6);
ALTER TABLE "comments" ADD COLUMN "resolved_by_id" INTEGER;
CREATE INDEX "comments_parent_id_idx" ON "comments"("parent_id");
ALTER TABLE "comments" ADD CONSTRAINT "comments_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "comments"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "comments" ADD CONSTRAINT "comments_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
