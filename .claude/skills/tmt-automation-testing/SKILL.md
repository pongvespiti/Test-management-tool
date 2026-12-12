---
name: tmt-automation-testing
description: Use when writing, running or fixing automated tests in TMT (Jest unit, API e2e with PostgreSQL, web Testing Library) or deciding the test strategy for a change.
---

# TMT automation testing

## Infrastructure (verified)

- Jest 30 everywhere; API uses `@swc/jest`, ESM via `node --experimental-vm-modules`.
- API unit: `pnpm --filter @tmt/api test`. API e2e (supertest, real PostgreSQL 16):
  `pnpm --filter @tmt/api test:e2e` with `TEST_DATABASE_URL` (the database is dropped and re-created
  from migrations). Specs: `apps/api/test/*.e2e-spec.ts`, helpers in `apps/api/test/helpers.ts`.
- Shared: `pnpm --filter @tmt/shared test`. Database: `pnpm --filter @tmt/database test`.
- Web: `pnpm --filter @tmt/web test` (Jest + Testing Library; `renderWithProviders`, `mockApi`).
- Lint oxlint, format Prettier. CI (`.github/workflows/ci.yml`): verify, e2e, docker build.
- Last recorded green counts (2026-12-01, from root `CLAUDE.md`): shared 160, API unit 653,
  API e2e 393, web 981. Re-run to confirm; do not quote as current.

## Rules

- Every change ships with tests next to it; e2e for any permission or data-shape change.
- Never skip, disable or loosen a test to get green.
- No real names in fixtures. No browser E2E suite exists in the repo; screen checks against the
  mockup use Playwright from the environment, not a new repo dependency, unless the owner approves.
- `next build` can fail once with `_global-error ... useContext`; run again before investigating.
