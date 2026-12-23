-- Product catalog, round 4b: the change points of an SW/EEPROM set that went from Develop to Final.

-- CreateEnum
CREATE TYPE "catalog_change_decision" AS ENUM ('test_again', 'no_new_test');

-- AlterTable
ALTER TABLE "catalog_configurations" ADD COLUMN     "finalised_at" TIMESTAMPTZ(6),
ADD COLUMN     "finalised_by_id" INTEGER;

-- CreateTable
CREATE TABLE "catalog_change_points" (
    "id" SERIAL NOT NULL,
    "configuration_id" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "decision" "catalog_change_decision" NOT NULL,
    "reason" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "decided_by_id" INTEGER,
    "decided_at" TIMESTAMPTZ(6) NOT NULL,
    "withdrawn_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_change_points_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_change_point_functions" (
    "change_point_id" INTEGER NOT NULL,
    "function_id" INTEGER NOT NULL,
    "control_path" "catalog_control_path" NOT NULL,

    CONSTRAINT "catalog_change_point_functions_pkey" PRIMARY KEY ("change_point_id","function_id","control_path")
);

-- CreateIndex
CREATE INDEX "catalog_change_points_configuration_id_idx" ON "catalog_change_points"("configuration_id");

-- CreateIndex
CREATE INDEX "catalog_change_point_functions_function_id_idx" ON "catalog_change_point_functions"("function_id");

-- AddForeignKey
ALTER TABLE "catalog_configurations" ADD CONSTRAINT "catalog_configurations_finalised_by_id_fkey" FOREIGN KEY ("finalised_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_change_points" ADD CONSTRAINT "catalog_change_points_decided_by_id_fkey" FOREIGN KEY ("decided_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_change_points" ADD CONSTRAINT "catalog_change_points_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_change_points" ADD CONSTRAINT "catalog_change_points_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_change_points" ADD CONSTRAINT "catalog_change_points_configuration_id_fkey" FOREIGN KEY ("configuration_id") REFERENCES "catalog_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_change_point_functions" ADD CONSTRAINT "catalog_change_point_functions_change_point_id_fkey" FOREIGN KEY ("change_point_id") REFERENCES "catalog_change_points"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_change_point_functions" ADD CONSTRAINT "catalog_change_point_functions_function_id_fkey" FOREIGN KEY ("function_id") REFERENCES "catalog_functions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Only a Final set was reviewed. Who did it may be null: the account can be deleted.
ALTER TABLE "catalog_configurations" ADD CONSTRAINT "catalog_configurations_finalised_check" CHECK ("label" = 'final' OR ("finalised_at" IS NULL AND "finalised_by_id" IS NULL));
