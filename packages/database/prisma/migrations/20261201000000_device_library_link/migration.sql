-- Lab devices point to their model in the device library (item id in projects.device_library).
ALTER TABLE "devices" ADD COLUMN "library_item_id" TEXT;
-- Existing devices are matched to the library once; devices added or unlinked by hand are not.
ALTER TABLE "devices" ADD COLUMN "library_link_checked" BOOLEAN NOT NULL DEFAULT false;
