-- Own width of the case list on the Test run page (PENDING A23): a percent chosen by dragging the
-- divider; null = the default from the options. The range is checked by the API, not the database.
ALTER TABLE "users" ADD COLUMN "run_list_percent" INTEGER;
