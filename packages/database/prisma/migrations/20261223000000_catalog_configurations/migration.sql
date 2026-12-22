-- Product catalog, round 2: SW/EEPROM sets and the time each class uses one.
-- btree_gist lets the exclusion constraint below compare class ids. It is a trusted extension: the
-- owner of the database may create it, no superuser is needed.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- CreateEnum
CREATE TYPE "catalog_set_label" AS ENUM ('develop', 'final');

-- CreateEnum
CREATE TYPE "catalog_period_source" AS ENUM ('manual');

-- AlterEnum
ALTER TYPE "catalog_action" ADD VALUE 'recorded';
ALTER TYPE "catalog_action" ADD VALUE 'corrected';

-- CreateTable
CREATE TABLE "catalog_configurations" (
    "id" SERIAL NOT NULL,
    "sw_indoor" TEXT NOT NULL DEFAULT '',
    "sw_outdoor" TEXT NOT NULL DEFAULT '',
    "eeprom_indoor" TEXT NOT NULL DEFAULT '',
    "eeprom_outdoor" TEXT NOT NULL DEFAULT '',
    "label" "catalog_set_label" NOT NULL,
    "corrected_to_id" INTEGER,
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "catalog_class_configurations" (
    "id" SERIAL NOT NULL,
    "class_id" INTEGER NOT NULL,
    "configuration_id" INTEGER NOT NULL,
    "valid_from" DATE,
    "valid_to" DATE,
    "source" "catalog_period_source" NOT NULL DEFAULT 'manual',
    "created_by_id" INTEGER,
    "updated_by_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "catalog_class_configurations_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "catalog_configurations_sw_indoor_idx" ON "catalog_configurations"("sw_indoor");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_configurations_ids_key" ON "catalog_configurations"("sw_indoor", "sw_outdoor", "eeprom_indoor", "eeprom_outdoor");

-- CreateIndex
CREATE INDEX "catalog_class_configurations_configuration_id_idx" ON "catalog_class_configurations"("configuration_id");

-- CreateIndex
CREATE UNIQUE INDEX "catalog_class_configurations_current_key" ON "catalog_class_configurations"("class_id") WHERE (valid_to IS NULL);

-- AddForeignKey
ALTER TABLE "catalog_configurations" ADD CONSTRAINT "catalog_configurations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_configurations" ADD CONSTRAINT "catalog_configurations_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_configurations" ADD CONSTRAINT "catalog_configurations_corrected_to_id_fkey" FOREIGN KEY ("corrected_to_id") REFERENCES "catalog_configurations"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_updated_by_id_fkey" FOREIGN KEY ("updated_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_class_id_fkey" FOREIGN KEY ("class_id") REFERENCES "catalog_classes"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_configuration_id_fkey" FOREIGN KEY ("configuration_id") REFERENCES "catalog_configurations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A set has at least one ID ('' = not recorded).
ALTER TABLE "catalog_configurations" ADD CONSTRAINT "catalog_configurations_any_id_check" CHECK ("sw_indoor" <> '' OR "sw_outdoor" <> '' OR "eeprom_indoor" <> '' OR "eeprom_outdoor" <> '');

-- A period has at least one day; "valid_to" is the first day that no longer counts.
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_days_check" CHECK ("valid_from" < "valid_to");

-- The periods of a class never overlap; a start that is not known (null) is before every date.
ALTER TABLE "catalog_class_configurations" ADD CONSTRAINT "catalog_class_configurations_no_overlap" EXCLUDE USING gist ("class_id" WITH =, daterange("valid_from", "valid_to") WITH &&);
