-- Device library (tree of typed items) replacing the environment lists; built lazily from env_dimensions.
ALTER TABLE "projects" ADD COLUMN "device_library" JSONB;
