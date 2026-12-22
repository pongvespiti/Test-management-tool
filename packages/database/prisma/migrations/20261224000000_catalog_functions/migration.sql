-- Product catalog, round 3: unit functions, the workbook headers that stand for them, and the
-- declared spec of each model. Added enum values are not used in this migration.

-- CreateEnum
CREATE TYPE "catalog_control_path" AS ENUM ('app', 'remote');

-- CreateEnum
CREATE TYPE "catalog_spec_value" AS ENUM ('read_write', 'read_only', 'not_supported', 'unknown');

-- CreateEnum
CREATE TYPE "catalog_spec_source" AS ENUM ('workbook', 'manual');

-- AlterEnum
ALTER TYPE "catalog_action" ADD VALUE 'merged';

-- AlterEnum
ALTER TYPE "catalog_entity_type" ADD VALUE 'function';
ALTER TYPE "catalog_entity_type" ADD VALUE 'spec';

-- CreateTable
CREATE TABLE "catalog_functions" (
    "id" SERIAL NOT NULL,
    "group_name" TEXT NOT NULL,
    "group_order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "name_th" TEXT,
    "name_key" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "retired_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_functions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_function_headers" (
    "header_key" TEXT NOT NULL,
    "function_id" INTEGER,

    CONSTRAINT "catalog_function_headers_pkey" PRIMARY KEY ("header_key")
);

-- CreateTable
CREATE TABLE "catalog_specs" (
    "id" SERIAL NOT NULL,
    "model_id" INTEGER NOT NULL,
    "control_path" "catalog_control_path" NOT NULL,
    "function_id" INTEGER NOT NULL,
    "value" "catalog_spec_value" NOT NULL,
    "workbook_value" "catalog_spec_value",
    "source" "catalog_spec_source" NOT NULL DEFAULT 'manual',
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_specs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "catalog_functions_name_key_key" ON "catalog_functions"("name_key");

-- CreateIndex
CREATE INDEX "catalog_function_headers_function_id_idx" ON "catalog_function_headers"("function_id");

-- CreateIndex
CREATE INDEX "catalog_specs_function_id_idx" ON "catalog_specs"("function_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_specs_model_id_control_path_function_id_key" ON "catalog_specs"("model_id", "control_path", "function_id");

-- AddForeignKey
ALTER TABLE "catalog_functions" ADD CONSTRAINT "catalog_functions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_functions" ADD CONSTRAINT "catalog_functions_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_function_headers" ADD CONSTRAINT "catalog_function_headers_function_id_fkey" FOREIGN KEY ("function_id") REFERENCES "catalog_functions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_specs" ADD CONSTRAINT "catalog_specs_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_specs" ADD CONSTRAINT "catalog_specs_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_specs" ADD CONSTRAINT "catalog_specs_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_specs" ADD CONSTRAINT "catalog_specs_function_id_fkey" FOREIGN KEY ("function_id") REFERENCES "catalog_functions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
