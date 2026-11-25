-- Lab devices point to their model in the device library (item id in projects.device_library).
ALTER TABLE "devices" ADD COLUMN "library_item_id" TEXT;
