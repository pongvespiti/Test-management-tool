# TMT — Test Management Tool (root)

Read this first, then the `CLAUDE.md` of the folder you are working in. Longer background:
`docs/architecture.md`, `docs/conventions.md`, `docs/deployment.md`, `docs/adr/`, and the
designs/plans in `docs/superpowers/{specs,plans}/`.

## What this is

An on-premise web tool for one team (IoT application testers, MZ Smart control system step
testing) to manage **test cases, test plans, test runs, defects and reports**. It replaces the
team's Excel workbooks and must import them and export reports that match the team's controlled
forms. The owner is an IoT application tester; he is not a full-time developer, so explain choices
plainly.

Concepts: Project → Release → **Test plan** (= one test report document with doc no., purpose,
method, judgement criteria) → **Test runs** (one run = one environment set / configuration) →
results per case. Library: Suites (custom fields, environment template) → sections → test cases.
Sign-off stays **hand-signed** (boxes left blank on export; no e-approval). Exported reports must
match the controlled form 100% (template-based export, see `packages/excel`).

## Stack (keep it — do not swap)

pnpm workspaces + Turborepo monorepo · TypeScript strict, ESM · `apps/api` NestJS 12 + Prisma 7 +
PostgreSQL 16 · `apps/web` Next.js 16 (App Router), React 19, shadcn/ui (new-york, Radix), Tailwind
v4, TanStack Query, react-hook-form, lucide-react, sonner, cmdk, recharts · `packages/shared` Zod
schemas, DTO types, enums, pure logic · `packages/database` Prisma schema/migrations ·
`packages/excel` workbook import/export · Jest 30, oxlint, Prettier.

## Commands

```bash
pnpm install && pnpm db:generate && pnpm build     # first time (then db:deploy, db:seed)
pnpm dev                                          # API :4000, web :3000
pnpm typecheck | pnpm lint | pnpm test            # all workspaces
pnpm --filter @tmt/api test:e2e                   # needs TEST_DATABASE_URL (real PostgreSQL)
pnpm --filter @tmt/web test
```

- After editing `packages/shared` run `pnpm --filter @tmt/shared build` before the apps see it.
- After editing `schema.prisma`: add a migration, then `pnpm db:generate` and build `@tmt/database`.
- `next build` occasionally fails once with `_global-error … useContext`; run it again.
- Test counts when last green (2026-11-26): shared 133, API unit 616, API e2e 358, web 875;
  lint 0 errors.

## Owner's standing rules (must follow)

1. Same tech stack, **monorepo** architecture. No new UI system (Astryx was evaluated and
   rejected: beta, second UI system).
2. **No hard-coding** (URLs, secrets, limits, lists, environment values): env vars validated at
   start-up, or the database.
3. **Clean code**: small focused files, clear names, no duplication, tests with every change.
4. **No fixed constant lists in the frontend for data the backend owns.** The backend returns it in
   a DTO (`packages/shared`); the web renders what it gets. Choice lists and limits come from
   `GET /api/v1/options` (`OptionsDTO`, `useOptions()`); controls stay disabled until it arrives.
   Text and colours for showing a value stay in the web.
5. **No `fetch` in components or feature files.** Every API call lives in
   `apps/web/src/services/` (one client + one file per resource). **No axios.**
6. Data and names: **no company names, real product/model names or real person names** in the
   repo, seed, fixtures or tests (use ACU-01, TEAM, Phone A …). Only exception: the creator
   credit. The lab's real Excel files never go into the repo.
7. English for code, comments, UI text, commit messages.

## How to work with the owner

- Reply in **Thai**, concise, no emoji. Mockup images are made in Thai and English.
- Content/doc updates: just do them to the end, do not ask permission each time.
- **No zip files** unless he asks.
- Before starting any real task, state the task, then after it say what comes next and in what
  order. Keep the single roadmap (project doc `TMT_roadmap.md`, summarised below) updated every
  time. New requests are sorted into: do now (bug / part of current work / not matching an
  approved design) · queue · needs his decision (ask one question) · not recommended (say why).
- **Screen work must be compared against the approved mockup** (take a screenshot of the real
  page and put it beside the mockup) and the remaining differences reported. The
  Device-under-test mockups were approved by the owner; the images are not in the repo (ask him
  for them or see `docs/superpowers/specs/2026-11-25-device-under-test-design.md`).
- Commit trailers used so far: `Co-Authored-By: …` and `Claude-Session: …` lines.

## Roadmap / pending work (in this order)

Done: Device under test R1 (table, editor, quick edit, formal print), R2 (views B/C/D/F, per-user
view, row limits + Show all, collapse, combine picks), R3 (print page setup), 3.5 (look matches the
mockup), OptionsDTO, device library + Pick from library, menu regrouping.

1. **R4 Excel** for Device under test: sub-columns, per-row sub-header, same page setup as print,
   styles formal / A / C (cards B and tree D fall back to the formal table).
2. **R5 project colours**: table header background/text, group fill, stripes, colour per type and
   per value, preset palette, contrast warning; also a group name on library types (the mockup's
   UNIT / MOBILE header row in view C is a library type label today).
3. **6** move remaining hard-coded values to the backend: suite field limit (40), token expiry
   choices, My work ranges.
4. **6.1** replace plain `<table>`/`<button>` with shadcn where possible; document the exceptions
   in `docs/conventions.md`.
5. **6.2** tune the shadcn theme (colours, IBM Plex Sans Thai, radius 0.75rem, card shadows,
   uppercase table headings, white selected-menu card with blue left bar). Do not use Astryx.
6. **7** small device-library leftovers (deeper pick choices, per-item rename, note editing,
   pick can exceed the row limit, Link… keeps old model text).
7. **8** QR codes for test stands + mobile stand page.
8. **9** update the manual and slides to the new menu (after 1–5).
9. **10** after the pilot: ⓘ help on each page, defects in the Test run page, latest-results table
   over several builds, Traceability filter, finish the Thai translation, time-based
   notifications, reusable case sets.

Decided not to build: long-run test, firmware as a separate build, many runs from one device set,
readiness gates, Kanban board, Jira release sync, read-only shared dashboard, AI test generation,
MCP server, manual hour logging, SSO/LDAP (for now), e-approval.

## Getting the code out / deploying

- The work was done in a cloud session; **62 commits on `main` were never pushed** (the git proxy
  returned 403). If you are reading this from a fresh checkout they are already with you.
- On deploy run `pnpm db:deploy`. Migrations added recently: `20261130000000_device_library`,
  `20261201000000_device_library_link`, `20261202000000_device_table`,
  `20261203000000_device_table_views`, `20261204000000_print_setup`.
- Optional env: `REPORT_PERIOD_DAYS` (default `7,14,30,90`), `REPORT_DEFAULT_DAYS` (default 30,
  must be in the list; the API refuses to start otherwise).
- The team still has to test with real Jira and real Excel files, try backup/restore
  (`scripts/backup.sh`, `scripts/restore.sh`) and set a backup cron.
