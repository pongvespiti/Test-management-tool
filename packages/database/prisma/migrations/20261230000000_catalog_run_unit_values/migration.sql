-- Product catalog, round 7: requests to change model data, their history and their notifications. In a
-- migration of its own, because PostgreSQL cannot use a new enum value in the transaction that adds it.

-- AlterEnum
ALTER TYPE "catalog_action" ADD VALUE 'proposed';
ALTER TYPE "catalog_action" ADD VALUE 'approved';
ALTER TYPE "catalog_action" ADD VALUE 'rejected';
ALTER TYPE "catalog_action" ADD VALUE 'withdrawn';
ALTER TYPE "catalog_change_source" ADD VALUE 'proposal';
ALTER TYPE "catalog_entity_type" ADD VALUE 'proposal';
ALTER TYPE "catalog_period_source" ADD VALUE 'run';
ALTER TYPE "notification_kind" ADD VALUE 'catalog_proposal';
ALTER TYPE "notification_kind" ADD VALUE 'catalog_proposal_decided';
