-- Existing defects follow the new workflow (a new enum value can only be used after the
-- migration that added it has committed, hence this second file).
-- Resolved with a fix build = a build is there to retest.
UPDATE "defects" SET "status" = 'ready_for_verification'
  WHERE "status" = 'resolved' AND "fixed_in_build_id" IS NOT NULL;
-- Open with an assignee = assigned.
UPDATE "defects" SET "status" = 'assigned'
  WHERE "status" = 'open' AND "assignee_id" IS NOT NULL;
