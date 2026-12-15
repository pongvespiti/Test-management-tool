-- Project role "developer": works the defects (edit, assign, move, comment) but records no test results.
ALTER TYPE "project_role" ADD VALUE IF NOT EXISTS 'developer' BEFORE 'tester';
