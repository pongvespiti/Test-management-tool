-- Product catalog, round 4b: history of Change to Final. In a migration of its own, because PostgreSQL
-- cannot use a new enum value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "catalog_entity_type" ADD VALUE 'configuration';

-- AlterEnum
ALTER TYPE "catalog_action" ADD VALUE 'finalised';
ALTER TYPE "catalog_action" ADD VALUE 'points_changed';
ALTER TYPE "catalog_action" ADD VALUE 'reopened';
