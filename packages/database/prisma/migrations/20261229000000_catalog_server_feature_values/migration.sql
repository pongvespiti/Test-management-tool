-- Product catalog, round 6: history of server features and their values. In a migration of its own,
-- because PostgreSQL cannot use a new enum value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "catalog_entity_type" ADD VALUE 'server_feature';
ALTER TYPE "catalog_entity_type" ADD VALUE 'server_value';
