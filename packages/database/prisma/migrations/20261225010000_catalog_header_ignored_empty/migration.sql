-- A column that was ignored while it had no mark is asked about again when it gets marks.

-- AlterTable
ALTER TABLE "catalog_function_headers" ADD COLUMN     "ignored_empty" BOOLEAN NOT NULL DEFAULT false;
