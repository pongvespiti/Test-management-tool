-- Product catalog, round 5: the app versions, the app support of a model (no row = Not set) and the
-- app version a release tests. Only new objects and one empty column: no existing row changes.

-- CreateEnum
CREATE TYPE "catalog_app_status" AS ENUM ('supported', 'planned', 'not_planned');

-- AlterTable
ALTER TABLE "releases" ADD COLUMN     "app_version_id" INTEGER;

-- CreateTable
CREATE TABLE "app_versions" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "sort_key" TEXT NOT NULL,
    "target_on" DATE NOT NULL,
    "released_on" DATE,
    "note" TEXT,
    "retired_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "app_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_app_supports" (
    "id" SERIAL NOT NULL,
    "model_id" INTEGER NOT NULL,
    "status" "catalog_app_status" NOT NULL,
    "since_version_id" INTEGER,
    "planned_version_id" INTEGER,
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_app_supports_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "app_versions_sort_key_key" ON "app_versions"("sort_key");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_app_supports_model_id_key" ON "catalog_app_supports"("model_id");

-- CreateIndex
CREATE INDEX "catalog_app_supports_since_version_id_idx" ON "catalog_app_supports"("since_version_id");

-- CreateIndex
CREATE INDEX "catalog_app_supports_planned_version_id_idx" ON "catalog_app_supports"("planned_version_id");

-- CreateIndex
CREATE INDEX "releases_app_version_id_idx" ON "releases"("app_version_id");

-- AddForeignKey
ALTER TABLE "releases" ADD CONSTRAINT "releases_app_version_id_fkey" FOREIGN KEY ("app_version_id") REFERENCES "app_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_versions" ADD CONSTRAINT "app_versions_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "app_versions" ADD CONSTRAINT "app_versions_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_app_supports" ADD CONSTRAINT "catalog_app_supports_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_app_supports" ADD CONSTRAINT "catalog_app_supports_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_app_supports" ADD CONSTRAINT "catalog_app_supports_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "catalog_models"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_app_supports" ADD CONSTRAINT "catalog_app_supports_since_version_id_fkey" FOREIGN KEY ("since_version_id") REFERENCES "app_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_app_supports" ADD CONSTRAINT "catalog_app_supports_planned_version_id_fkey" FOREIGN KEY ("planned_version_id") REFERENCES "app_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Supported names the version since which, Planned the version for which, Not planned neither.
ALTER TABLE "catalog_app_supports" ADD CONSTRAINT "catalog_app_supports_version_check" CHECK (
  ("status" = 'supported' AND "since_version_id" IS NOT NULL AND "planned_version_id" IS NULL)
  OR ("status" = 'planned' AND "since_version_id" IS NULL AND "planned_version_id" IS NOT NULL)
  OR ("status" = 'not_planned' AND "since_version_id" IS NULL AND "planned_version_id" IS NULL)
);
