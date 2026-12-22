-- Product catalog, round 1: an administrator marks who is in the server team.

-- AlterTable
ALTER TABLE "users" ADD COLUMN "is_server_team" BOOLEAN NOT NULL DEFAULT false;
