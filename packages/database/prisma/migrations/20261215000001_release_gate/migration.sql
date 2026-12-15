-- Release quality gate of a project (Reports › Release summary); NULL = default criteria.
ALTER TABLE "projects" ADD COLUMN "release_gate" JSONB;
