-- AlterTable
ALTER TABLE "suites" ADD COLUMN "env_pins" JSONB NOT NULL DEFAULT '[]';
