-- Product catalog, round 7: requests to change the SW/EEPROM IDs of a class, and the unit a run tested.
-- Only new objects and two empty columns: no existing row changes, and old runs get no unit.

-- CreateEnum
CREATE TYPE "catalog_proposal_kind" AS ENUM ('new_configuration', 'id_correction');

-- CreateEnum
CREATE TYPE "catalog_proposal_origin" AS ENUM ('run', 'classes');

-- CreateEnum
CREATE TYPE "catalog_proposal_status" AS ENUM ('waiting', 'approved', 'rejected', 'withdrawn');

-- CreateEnum
CREATE TYPE "run_configuration_source" AS ENUM ('at_test', 'copied');

-- AlterTable
ALTER TABLE "catalog_changes" ADD COLUMN     "proposal_id" INTEGER;

-- AlterTable
ALTER TABLE "catalog_class_configurations" ADD COLUMN     "proposal_id" INTEGER;

-- CreateTable
CREATE TABLE "catalog_proposals" (
    "id" SERIAL NOT NULL,
    "kind" "catalog_proposal_kind" NOT NULL,
    "origin" "catalog_proposal_origin" NOT NULL,
    "class_id" INTEGER NOT NULL,
    "configuration_id" INTEGER,
    "sw_indoor" TEXT NOT NULL DEFAULT '',
    "sw_outdoor" TEXT NOT NULL DEFAULT '',
    "eeprom_indoor" TEXT NOT NULL DEFAULT '',
    "eeprom_outdoor" TEXT NOT NULL DEFAULT '',
    "not_read" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "label" "catalog_set_label" NOT NULL,
    "valid_from" DATE,
    "note" TEXT,
    "status" "catalog_proposal_status" NOT NULL DEFAULT 'waiting',
    "run_id" INTEGER,
    "run_project_id" INTEGER,
    "evidence_no" TEXT NOT NULL,
    "run_code" TEXT NOT NULL,
    "run_plan_doc_no" TEXT NOT NULL,
    "run_project_key" TEXT NOT NULL,
    "run_tested_on" DATE,
    "run_app_version" JSONB,
    "run_left_at" TIMESTAMPTZ(6),
    "decided_by_id" INTEGER,
    "decided_at" TIMESTAMPTZ(6),
    "decision_note" TEXT,
    "decided_kind" "catalog_proposal_kind",
    "decided_configuration_id" INTEGER,
    "decided_wrong_configuration_id" INTEGER,
    "created_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_proposals_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "run_configurations" (
    "run_id" INTEGER NOT NULL,
    "class_id" INTEGER NOT NULL,
    "configuration_id" INTEGER,
    "proposal_id" INTEGER,
    "source" "run_configuration_source" NOT NULL,
    "copied_from_run_id" INTEGER,
    "label" "catalog_set_label",
    "model_code" TEXT NOT NULL,
    "class_code" TEXT NOT NULL,
    "sw_indoor" TEXT NOT NULL DEFAULT '',
    "sw_outdoor" TEXT NOT NULL DEFAULT '',
    "eeprom_indoor" TEXT NOT NULL DEFAULT '',
    "eeprom_outdoor" TEXT NOT NULL DEFAULT '',
    "label_read" "catalog_set_label",
    "label_answered" BOOLEAN NOT NULL DEFAULT false,
    "env_entries" JSONB NOT NULL DEFAULT '[]',
    "linked_by_id" INTEGER,
    "linked_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "corrected_by_id" INTEGER,
    "corrected_at" TIMESTAMPTZ(6),
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "run_configurations_pkey" PRIMARY KEY ("run_id")
);

-- CreateIndex
CREATE INDEX "catalog_proposals_status_created_at_idx" ON "catalog_proposals"("status", "created_at");

-- CreateIndex
CREATE INDEX "catalog_proposals_class_id_idx" ON "catalog_proposals"("class_id");

-- CreateIndex
CREATE INDEX "catalog_proposals_run_id_idx" ON "catalog_proposals"("run_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_proposals_waiting_key" ON "catalog_proposals"("class_id", "sw_indoor", "sw_outdoor", "eeprom_indoor", "eeprom_outdoor") WHERE (status = 'waiting');

-- CreateIndex
CREATE INDEX "run_configurations_configuration_id_idx" ON "run_configurations"("configuration_id");

-- CreateIndex
CREATE INDEX "run_configurations_class_id_idx" ON "run_configurations"("class_id");

-- CreateIndex
CREATE INDEX "run_configurations_proposal_id_idx" ON "run_configurations"("proposal_id");

-- CreateIndex
CREATE INDEX "catalog_changes_proposal_id_idx" ON "catalog_changes"("proposal_id");

-- CreateIndex
CREATE INDEX "catalog_class_configurations_proposal_id_idx" ON "catalog_class_configurations"("proposal_id");

-- AddForeignKey
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "catalog_proposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_changes" ADD CONSTRAINT "catalog_changes_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "catalog_proposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "catalog_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_configuration_id_fkey" FOREIGN KEY ("configuration_id") REFERENCES "catalog_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_decided_configuration_id_fkey" FOREIGN KEY ("decided_configuration_id") REFERENCES "catalog_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_decided_wrong_configuration_id_fkey" FOREIGN KEY ("decided_wrong_configuration_id") REFERENCES "catalog_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_run_project_id_fkey" FOREIGN KEY ("run_project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_linked_by_id_fkey" FOREIGN KEY ("linked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_corrected_by_id_fkey" FOREIGN KEY ("corrected_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_run_id_fkey" FOREIGN KEY ("run_id") REFERENCES "test_runs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_copied_from_run_id_fkey" FOREIGN KEY ("copied_from_run_id") REFERENCES "test_runs"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "catalog_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_configuration_id_fkey" FOREIGN KEY ("configuration_id") REFERENCES "catalog_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_proposal_id_fkey" FOREIGN KEY ("proposal_id") REFERENCES "catalog_proposals"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- A correction names the wrong set, a new set has none.
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_kind_check" CHECK (
  ("kind" = 'id_correction') = ("configuration_id" IS NOT NULL)
);

-- A waiting request has no decision, every other one says when it ended.
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_waiting_check" CHECK (
  CASE WHEN "status" = 'waiting'
    THEN "decided_by_id" IS NULL AND "decided_at" IS NULL AND "decision_note" IS NULL
      AND "valid_from" IS NULL
    ELSE "decided_at" IS NOT NULL
  END
);

-- Only an approved request says what was approved; an approved correction also which set was wrong.
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_approved_check" CHECK (
  CASE WHEN "status" = 'approved'
    THEN "decided_kind" IS NOT NULL AND "decided_configuration_id" IS NOT NULL
      AND ("decided_kind" = 'id_correction') = ("decided_wrong_configuration_id" IS NOT NULL)
    ELSE "decided_kind" IS NULL AND "decided_configuration_id" IS NULL
      AND "decided_wrong_configuration_id" IS NULL
  END
);

-- A rejected request says why.
ALTER TABLE "catalog_proposals" ADD CONSTRAINT "catalog_proposals_rejected_check" CHECK (
  "status" <> 'rejected' OR btrim(coalesce("decision_note", '')) <> ''
);

-- A copied unit is only the class: nobody read its IDs yet.
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_copied_check" CHECK (
  "source" <> 'copied' OR (
    "configuration_id" IS NULL AND "proposal_id" IS NULL AND "label" IS NULL AND "label_read" IS NULL
    AND "sw_indoor" = '' AND "sw_outdoor" = '' AND "eeprom_indoor" = '' AND "eeprom_outdoor" = ''
  )
);

-- The label that counts is that of a linked set.
ALTER TABLE "run_configurations" ADD CONSTRAINT "run_configurations_label_check" CHECK (
  ("label" IS NULL) = ("configuration_id" IS NULL)
);
