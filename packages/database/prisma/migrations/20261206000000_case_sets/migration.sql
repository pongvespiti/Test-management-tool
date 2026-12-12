-- Reusable case sets: named selections of cases of one suite, used when creating or filling runs.
CREATE TABLE "case_sets" (
    "id" SERIAL NOT NULL,
    "project_id" INTEGER NOT NULL,
    "suite_id" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "case_sets_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "case_set_items" (
    "case_set_id" INTEGER NOT NULL,
    "test_case_id" INTEGER NOT NULL,
    "added_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_set_items_pkey" PRIMARY KEY ("case_set_id","test_case_id")
);

CREATE UNIQUE INDEX "case_sets_suite_id_name_key" ON "case_sets"("suite_id", "name");
CREATE INDEX "case_sets_project_id_idx" ON "case_sets"("project_id");
CREATE INDEX "case_set_items_test_case_id_idx" ON "case_set_items"("test_case_id");

ALTER TABLE "case_sets" ADD CONSTRAINT "case_sets_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "case_sets" ADD CONSTRAINT "case_sets_suite_id_fkey" FOREIGN KEY ("suite_id") REFERENCES "suites"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "case_sets" ADD CONSTRAINT "case_sets_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "case_sets" ADD CONSTRAINT "case_sets_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "case_set_items" ADD CONSTRAINT "case_set_items_case_set_id_fkey" FOREIGN KEY ("case_set_id") REFERENCES "case_sets"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "case_set_items" ADD CONSTRAINT "case_set_items_test_case_id_fkey" FOREIGN KEY ("test_case_id") REFERENCES "test_cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
