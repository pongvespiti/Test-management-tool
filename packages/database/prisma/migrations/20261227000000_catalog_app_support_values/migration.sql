-- Product catalog, round 5: history of app versions and app support. In a migration of its own,
-- because PostgreSQL cannot use a new enum value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "catalog_entity_type" ADD VALUE 'app_version';
ALTER TYPE "catalog_entity_type" ADD VALUE 'app_support';

-- AlterEnum
ALTER TYPE "catalog_action" ADD VALUE 'confirmed';
