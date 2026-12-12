-- "Other work" requests to technicians: a free-text title, and the stand is optional.
ALTER TYPE "stand_request_kind" ADD VALUE 'other';
ALTER TABLE "stand_requests" ALTER COLUMN "stand_id" DROP NOT NULL;
ALTER TABLE "stand_requests" ADD COLUMN "title" TEXT;
