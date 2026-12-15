---
name: tmt-database-engineering
description: Use when changing the TMT Prisma schema, writing migrations, designing tables/indexes/constraints, or touching seeds and fixtures.
---

# TMT database engineering

Engine PostgreSQL 16 (self-hosted container), Prisma 7 with the node-postgres adapter.
Schema: `packages/database/prisma/schema.prisma`; migrations: `packages/database/prisma/migrations/<YYYYMMDDHHMMSS>_<name>/`.

## Conventions (from the schema header)

- Models PascalCase singular, tables snake_case plural via `@@map`, columns snake_case via `@map`.
- Enum values mirror `packages/shared/src/enums.ts` exactly: change both.
- Audit columns `created_by_id` / `updated_by_id` reference users, `ON DELETE SET NULL`.
- Timestamps `timestamptz`; calendar dates `date`. Soft delete only for test cases (run snapshots keep a copy).
- Add `@@index` for every foreign key / filter used by list endpoints; partial indexes are enabled (`partialIndexes`).

## Workflow

1. Edit `schema.prisma`, write the migration (hand-written SQL must match the schema).
2. `pnpm db:generate` then `pnpm --filter @tmt/database build`.
3. Update the schema test that lists tables.
4. `pnpm --filter @tmt/database test`; API e2e rebuilds `TEST_DATABASE_URL` from migrations, so an
   unclean migration fails them.
5. Add the migration name to the "deploy" list in root `CLAUDE.md`.

## Safety

Never connect to production. Connection strings come from `.env` (never committed). No real
customer/company/product/person names in seeds or fixtures. Multi-step writes use `$transaction`.
Secrets in rows are sealed (AES-256-GCM with `APP_SECRET`, ADR-008).
