-- Defects "Stuck > N days" view (queue item 6): days a defect may stay open before it counts as stuck.
ALTER TABLE "projects" ADD COLUMN "defect_stuck_days" INTEGER NOT NULL DEFAULT 3;
