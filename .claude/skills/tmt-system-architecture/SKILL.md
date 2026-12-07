---
name: tmt-system-architecture
description: Use for cross-cutting TMT design decisions — package boundaries, request flow, deployment shape, new modules, or anything that would change the monorepo stack or an ADR.
---

# TMT system architecture

Stack is fixed (owner's rule 1): pnpm + Turborepo, TypeScript strict ESM, NestJS 12 + Prisma 7 +
PostgreSQL 16, Next.js 16 App Router, shadcn/ui. Do not swap parts.

## Shape

```
Browser -> Next.js :3000 -(apps/web/src/proxy.ts rewrites /api/*)-> NestJS :4000 -> Prisma/pg -> PostgreSQL 16
                                                                   -> DATA_DIR (attachments, templates, app secret)
```

- One origin for the browser, first-party session cookie, no CORS.
- `packages/shared`: Zod schemas, DTOs, enums, pure logic; imports no other workspace.
- `packages/database`: schema + migrations + client. `packages/excel`: template-based import/export.
- Deployment: `docker-compose.yml` (db, one-shot migrate, api, web), on-premise.

## Rules

- Backend owns data lists and limits; web gets them via `GET /api/v1/options` (`OptionsDTO`).
- No hard-coded URLs, secrets, limits: env validated at start-up (`apps/api/src/config`) or database.
- Record a new hard-to-reverse decision as an ADR in `docs/adr/` (next number after 010) and update
  `docs/architecture.md`.
- Check `docs/adr/*` before proposing something that contradicts an accepted decision.
