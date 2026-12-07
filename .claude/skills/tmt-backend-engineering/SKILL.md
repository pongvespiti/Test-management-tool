---
name: tmt-backend-engineering
description: Use when adding or changing NestJS API code in apps/api — modules, controllers, services, DTOs, validation, errors, OpenAPI docs.
---

# TMT backend engineering (apps/api)

Authoritative detail: `apps/api/CLAUDE.md` and `docs/conventions.md` (API section). Summary:

- Layout: `src/modules/<feature>/` with `*.module.ts`, `*.controller.ts` (HTTP only),
  `*.service.ts`, `*.queries.ts`, `*.mapper.ts` (pure row -> DTO). `src/common` has guards,
  decorators, errors. `src/config` is the only reader of `process.env`.
- Every project route: `@ProjectPermission('<key>')`; also `@AdminOnly()`, `@SessionOnly()`,
  `@TechnicianAllowed()` where needed. List error codes with `@ApiErrorCodes(...)`.
- Every route needs an entry in `src/modules/openapi/route-docs.ts` (a test fails otherwise).
- Validate with shared Zod schemas; errors are `AppException` helpers with stable `UPPER_SNAKE` codes.
- Access the database only through `this.prisma.db`; multi-step changes in `$transaction`, with
  `ActivityService.log(tx, ...)` in the same transaction. Filter by `@CurrentProject()`.
- New env var: add to the config schema, `.env.example`, `docs/deployment.md`; expose lists/limits
  the web needs through `modules/options`.
- ESM: relative imports end in `.js`. Prisma JSON columns: `as unknown as Prisma.InputJsonValue`,
  `Prisma.DbNull` for null.

## Verify

`pnpm --filter @tmt/shared build` (if shared changed), `pnpm typecheck`, `pnpm lint`,
`pnpm --filter @tmt/api test`, and `pnpm --filter @tmt/api test:e2e` (needs `TEST_DATABASE_URL`).
Tests accompany every change.
