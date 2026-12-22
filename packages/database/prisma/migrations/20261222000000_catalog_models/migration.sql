-- Product catalog, round 1: AC models, sizes, classes and their history (one list for all projects).
-- "ref_no" is numbered by its own sequence, so a reference number is never used twice.

-- CreateEnum
CREATE TYPE "catalog_market_status" AS ENUM ('new', 'current', 'discontinued');

-- CreateEnum
CREATE TYPE "catalog_entity_type" AS ENUM ('model', 'class', 'size');

-- CreateEnum
CREATE TYPE "catalog_action" AS ENUM ('created', 'updated', 'retired', 'restored', 'deleted');

-- CreateEnum
CREATE TYPE "catalog_change_source" AS ENUM ('manual');

-- CreateTable
CREATE TABLE "catalog_models" (
    "id" SERIAL NOT NULL,
    "ref_no" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "code_key" TEXT NOT NULL,
    "markets" TEXT[],
    "market_status" "catalog_market_status" NOT NULL,
    "gen" TEXT NOT NULL,
    "remark" TEXT,
    "retired_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_models_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_sizes" (
    "id" SERIAL NOT NULL,
    "size" INTEGER NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "retired_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_sizes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_classes" (
    "id" SERIAL NOT NULL,
    "model_id" INTEGER NOT NULL,
    "size_id" INTEGER NOT NULL,
    "code" TEXT NOT NULL,
    "code_key" TEXT NOT NULL,
    "market_status" "catalog_market_status",
    "retired_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_classes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_changes" (
    "id" SERIAL NOT NULL,
    "operation_id" UUID NOT NULL,
    "model_id" INTEGER,
    "class_id" INTEGER,
    "model_code" TEXT,
    "entity_type" "catalog_entity_type" NOT NULL,
    "entity_id" INTEGER NOT NULL,
    "action" "catalog_action" NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "reason" TEXT,
    "source" "catalog_change_source" NOT NULL DEFAULT 'manual',
    "user_id" INTEGER,
    "at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "catalog_changes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "catalog_models_ref_no_key" ON "catalog_models"("ref_no");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_models_code_key_key" ON "catalog_models"("code_key");

-- CreateIndex
CREATE INDEX "catalog_models_market_status_idx" ON "catalog_models"("market_status");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_sizes_size_key" ON "catalog_sizes"("size");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_classes_code_key_key" ON "catalog_classes"("code_key");

-- CreateIndex
CREATE INDEX "catalog_classes_size_id_idx" ON "catalog_classes"("size_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_classes_model_id_size_id_key" ON "catalog_classes"("model_id", "size_id");

-- CreateIndex
CREATE INDEX "catalog_changes_model_id_at_idx" ON "catalog_changes"("model_id", "at");

-- CreateIndex
CREATE INDEX "catalog_changes_class_id_idx" ON "catalog_changes"("class_id");

-- CreateIndex
CREATE INDEX "catalog_changes_operation_id_idx" ON "catalog_changes"("operation_id");

-- CreateIndex
CREATE INDEX "catalog_changes_entity_type_entity_id_at_idx" ON "catalog_changes"("entity_type", "entity_id", "at");

-- AddForeignKey
ALTER TABLE "catalog_models" ADD CONSTRAINT "catalog_models_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_models" ADD CONSTRAINT "catalog_models_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_sizes" ADD CONSTRAINT "catalog_sizes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_sizes" ADD CONSTRAINT "catalog_sizes_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_classes" ADD CONSTRAINT "catalog_classes_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_classes" ADD CONSTRAINT "catalog_classes_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_classes" ADD CONSTRAINT "catalog_classes_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "catalog_models"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_classes" ADD CONSTRAINT "catalog_classes_size_id_fkey" FOREIGN KEY ("size_id") REFERENCES "catalog_sizes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_changes" ADD CONSTRAINT "catalog_changes_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "catalog_models"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_changes" ADD CONSTRAINT "catalog_changes_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "catalog_classes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_changes" ADD CONSTRAINT "catalog_changes_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

