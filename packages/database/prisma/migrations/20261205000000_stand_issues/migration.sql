-- Problems reported on a test stand (from its QR page) until a technician resolves them.
ALTER TYPE "notification_kind" ADD VALUE 'stand_issue';

CREATE TABLE "stand_issues" (
    "id" SERIAL NOT NULL,
    "stand_id" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "reported_by_id" INTEGER NOT NULL,
    "resolved_by_id" INTEGER,
    "resolved_at" TIMESTAMPTZ(6),
    "resolution_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stand_issues_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "stand_issues_stand_id_resolved_at_idx" ON "stand_issues"("stand_id", "resolved_at");

ALTER TABLE "stand_issues" ADD CONSTRAINT "stand_issues_stand_id_fkey" FOREIGN KEY ("stand_id") REFERENCES "stands"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stand_issues" ADD CONSTRAINT "stand_issues_reported_by_id_fkey" FOREIGN KEY ("reported_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "stand_issues" ADD CONSTRAINT "stand_issues_resolved_by_id_fkey" FOREIGN KEY ("resolved_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
