-- Project settings of the Device under test views ({ defaultView, limits }); null = defaults.
ALTER TABLE "projects" ADD COLUMN "device_table_settings" JSONB;
-- The user's own Device under test view (A, B, C, D, F); null = the project default.
ALTER TABLE "users" ADD COLUMN "device_table_view" TEXT;
