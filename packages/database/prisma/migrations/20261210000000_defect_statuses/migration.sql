-- New defect statuses: Assigned and Ready for Verification.
ALTER TYPE "defect_status" ADD VALUE 'assigned' BEFORE 'in_progress';
ALTER TYPE "defect_status" ADD VALUE 'ready_for_verification' BEFORE 'closed';
