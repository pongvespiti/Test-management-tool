-- A file copied into a defect: who attached the original. "created_by_id" stays the person who
-- copied it, who may delete the copy.
ALTER TABLE "attachments" ADD COLUMN "original_by_id" INTEGER;
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_original_by_id_fkey" FOREIGN KEY ("original_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Files copied before this migration: the same file (name and content) of the run case or test case
-- that the defect was logged from. Only when one person attached it, else the copy stays as it is.
WITH "originals" AS (
  SELECT c."id", min(o."created_by_id") AS "by_id"
  FROM "attachments" c
  JOIN "defects" d ON d."id" = c."entity_id" AND d."reporter_id" = c."created_by_id"
  JOIN "defect_links" l ON l."defect_id" = d."id"
  JOIN "attachments" o ON o."project_id" = c."project_id"
    AND o."sha256" = c."sha256"
    AND o."file_name" = c."file_name"
    AND o."created_at" < c."created_at"
    AND (
      (o."entity_type" = 'run_case' AND o."entity_id" = l."run_case_id")
      OR (o."entity_type" = 'test_case' AND o."entity_id" = l."test_case_id")
    )
  WHERE c."entity_type" = 'defect'
    -- Copies are made in the moment the defect is saved.
    AND c."created_at" < d."created_at" + interval '1 minute'
  GROUP BY c."id"
  HAVING count(DISTINCT o."created_by_id") = 1 AND count(*) = count(o."created_by_id")
)
UPDATE "attachments" a SET "original_by_id" = "originals"."by_id"
FROM "originals" WHERE a."id" = "originals"."id";
