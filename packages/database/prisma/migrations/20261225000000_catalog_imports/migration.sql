-- Product catalog, round 3: Excel import, the reference class its IDs belong to, and what the last
-- file said for each model. Added enum values are not used in this migration.

-- CreateEnum
CREATE TYPE "catalog_fitment" AS ENUM ('built_in', 'option', 'unknown');

-- AlterEnum
ALTER TYPE "catalog_change_source" ADD VALUE 'workbook';

-- AlterEnum
ALTER TYPE "catalog_period_source" ADD VALUE 'workbook';

-- AlterTable
ALTER TABLE "catalog_changes" ADD COLUMN     "import_id" INTEGER;

-- AlterTable
ALTER TABLE "catalog_class_configurations" ADD COLUMN     "import_id" INTEGER;

-- AlterTable
ALTER TABLE "catalog_classes" ADD COLUMN     "is_reference" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "catalog_models" ADD COLUMN     "fitment" "catalog_fitment" NOT NULL DEFAULT 'unknown',
ADD COLUMN     "manual_url" TEXT,
ADD COLUMN     "missing_since_import_id" INTEGER,
ADD COLUMN     "remote_code" TEXT,
ADD COLUMN     "workbook_eeprom_id" TEXT,
ADD COLUMN     "workbook_fields" JSONB,
ADD COLUMN     "workbook_sw_id" TEXT;

-- CreateTable
CREATE TABLE "catalog_imports" (
    "id" SERIAL NOT NULL,
    "file_name" TEXT NOT NULL,
    "sha256" TEXT NOT NULL,
    "sheet" TEXT NOT NULL,
    "function_ids" INTEGER[],
    "stats" JSONB NOT NULL,
    "decisions" JSONB NOT NULL,
    "diff" JSONB NOT NULL,
    "created_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_imports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "catalog_imports_created_at_idx" ON "catalog_imports"("created_at");

-- CreateIndex
CREATE INDEX "catalog_changes_import_id_idx" ON "catalog_changes"("import_id");

-- CreateIndex
CREATE INDEX "catalog_class_configurations_import_id_idx" ON "catalog_class_configurations"("import_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_classes_reference_key" ON "catalog_classes"("model_id") WHERE (is_reference);

-- CreateIndex
CREATE INDEX "catalog_models_missing_since_import_id_idx" ON "catalog_models"("missing_since_import_id");

-- AddForeignKey
ALTER TABLE "catalog_models" ADD CONSTRAINT "catalog_models_missing_since_import_id_fkey" FOREIGN KEY ("missing_since_import_id") REFERENCES "catalog_imports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "catalog_imports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_changes" ADD CONSTRAINT "catalog_changes_import_id_fkey" FOREIGN KEY ("import_id") REFERENCES "catalog_imports"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_imports" ADD CONSTRAINT "catalog_imports_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

