-- Product catalog, round 6: the features the server switches on, and for which classes and markets
-- each is on (no row = Not recorded). Only new objects: no existing row changes.

-- CreateTable
CREATE TABLE "catalog_server_features" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "name_th" TEXT,
    "name_key" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL,
    "retired_at" TIMESTAMPTZ(6),
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_server_features_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_server_enablements" (
    "id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "feature_id" INTEGER NOT NULL,
    "market" TEXT NOT NULL DEFAULT '',
    "enabled" BOOLEAN NOT NULL,
    "from_version_id" INTEGER,
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_server_enablements_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "catalog_server_features_name_key_key" ON "catalog_server_features"("name_key");

-- CreateIndex
CREATE INDEX "catalog_server_enablements_feature_id_idx" ON "catalog_server_enablements"("feature_id");

-- CreateIndex
CREATE INDEX "catalog_server_enablements_from_version_id_idx" ON "catalog_server_enablements"("from_version_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_server_enablements_class_id_feature_id_market_key" ON "catalog_server_enablements"("class_id", "feature_id", "market");

-- AddForeignKey
ALTER TABLE "catalog_server_features" ADD CONSTRAINT "catalog_server_features_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_server_features" ADD CONSTRAINT "catalog_server_features_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_server_enablements" ADD CONSTRAINT "catalog_server_enablements_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_server_enablements" ADD CONSTRAINT "catalog_server_enablements_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_server_enablements" ADD CONSTRAINT "catalog_server_enablements_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "catalog_classes"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_server_enablements" ADD CONSTRAINT "catalog_server_enablements_feature_id_fkey" FOREIGN KEY ("feature_id") REFERENCES "catalog_server_features"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_server_enablements" ADD CONSTRAINT "catalog_server_enablements_from_version_id_fkey" FOREIGN KEY ("from_version_id") REFERENCES "app_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A value that is off has no start version.
ALTER TABLE "catalog_server_enablements" ADD CONSTRAINT "catalog_server_enablements_version_check" CHECK (
  "enabled" OR "from_version_id" IS NULL
);

-- The features to start with. They have no author and no history row. Prisma gives "updated_at" no
-- default; "name_key" is what serverFeatureKey() of @tmt/shared gives (tested).
INSERT INTO "catalog_server_features" ("name", "name_th", "name_key", "sort_order", "updated_at") VALUES
  ('Energy monitoring', 'ดูการใช้พลังงาน', 'energy monitoring', 1, CURRENT_TIMESTAMP),
  ('Air card', 'แอร์การ์ด', 'air card', 2, CURRENT_TIMESTAMP),
  ('GPS Interlock', NULL, 'gps interlock', 3, CURRENT_TIMESTAMP),
  ('Service linkage', 'เชื่อมต่อบริการ', 'service linkage', 4, CURRENT_TIMESTAMP);
