# TMT — Test Management Tool (root)

Read this first, then **`PENDING.md`** (open questions, postponed work, unclear requests), then
the `CLAUDE.md` of the folder you are working in. Longer background:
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
Sign-off: Make / Check / Approve in the app with each signer's saved signature picture (since
2026-11-24); exports can still leave the boxes blank for hand signing. Exported reports must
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
- Test counts when last green (2026-12-01): shared 160, API unit 653, API e2e 393, web 981;
  lint 0 errors.

## Project skills (use them automatically)

Project skills live in `.claude/skills/`. Before starting work of these kinds, invoke the matching
skill and follow it (they point to the docs instead of repeating them):

| Work                                                         | Skill                       |
| ------------------------------------------------------------ | --------------------------- |
| New request or feature idea (before any design)              | `tmt-requirements-analysis` |
| Package boundaries, new module, ADR-level decision           | `tmt-system-architecture`   |
| Prisma schema, migration, seed, fixtures                     | `tmt-database-engineering`  |
| NestJS code in `apps/api`                                    | `tmt-backend-engineering`   |
| Screens and services in `apps/web`                           | `tmt-frontend-engineering`  |
| Auth, sessions, tokens, roles, permissions, guards, sign-off | `tmt-rbac-security`         |
| Plans, runs, cases, defects, report export behaviour         | `tmt-test-management-qa`    |
| Writing or fixing tests, test strategy                       | `tmt-automation-testing`    |
| Reports, dashboards, metrics, traceability                   | `tmt-kpi-analytics`         |
| CI, Docker, env vars, deploy, backup                         | `tmt-release-devops`        |

A `UserPromptSubmit` hook (`.claude/hooks/route-skills.mjs`, wired in `.claude/settings.json`) reads each
prompt and tells Claude which of these skills to invoke; keep its keyword list and this table in step.

Plugins are listed in `.claude/settings.json` (claude-code-setup, feature-dev, Superpowers,
code-review, security-guidance, context7, playwright, frontend-design, code-simplifier,
typescript-lsp). In a cloud session they are enabled from the claude.ai account.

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
  page and put it beside the mockup) and the remaining differences reported. Theme mockup
  (variant B, approved): `docs/mockups/theme-b/` (pictures + `tuned.css`). The Device-under-test
  mockups contain real model names, so they are not in the repo; the owner has the PNGs (design:
  `docs/superpowers/specs/2026-11-25-device-under-test-design.md`).
- **`PENDING.md` is kept up to date in the same turn** whenever a question is left open, work is
  postponed, a known limit is found or a request can be read more than one way; closed rows move
  to "ปิดแล้ว" with the date. Read it at the start of every session, remind the owner of group A
  after each finished task, and sync it to the project doc `claude/TMT_PENDING.md`. Before saying
  something is missing or asking him for a file, search `PENDING.md`, the project docs, `docs/`
  and the session scratchpad.
- Commit trailers used so far: `Co-Authored-By: …` and `Claude-Session: …` lines.

## Roadmap / pending work (in this order)

Done: Device under test R1 (table, editor, quick edit, formal print), R2 (views B/C/D/F, per-user
view, row limits + Show all, collapse, combine picks), R3 (print page setup), R4 (Excel export), R5 (project colours), 3.5 (look matches
the mockup), 8 (QR stickers for stands and devices, stand page for phones, stand problem reports), 7 (device-library leftovers; rename stays "everywhere" with a warning showing where and how many runs), 6.2 and 6.2b (theme variant B matches the approved mockup), 6.3 (grey rows collapse on screen, short in print and Excel), 6 and 6.0 (suite field limit, token expiry choices, My work ranges, step limits, token limit, notification and search sizes and poll interval come from the backend; list page sizes come with each page), 6.1 (shadcn clean-up, exceptions in `docs/conventions.md`), OptionsDTO, device library + Pick from library, menu regrouping, 9 (manuals and slides updated to the new menu, QR pages, devices library and Device under test; 15 slides; "Other work" added), 10a (ⓘ help on every page and the whole app in Thai), 10b (defects card on the Test run page, Reports tab "By build"), 10c (Traceability filters, reusable case sets), 10d (time-based reminders: runs, releases, stand bookings, devices), B13 (Retire / Restore in Device library), B15 ("Other work" requests to technicians), 11 (Test runs menu: all runs of the project in one list, filters, New test run asks for the plan first; Test plans stays the controlled-document menu).

1. **10** (owner chose to do it before B13 and B15, in this order): ~~10a ⓘ help on each page + finish the Thai translation~~ (done), ~~10b defects in the Test run page + latest-results table over several builds~~ (done), ~~10c Traceability filter + reusable case sets~~ (done), ~~10d time-based notifications~~ (done).
2. ~~**B13** "Retire" button in Device library~~ (done).
3. ~~**B15** "Other work" requests to technicians (e.g. make a simulator cable): free-text title, stand optional~~ (done).
4. ~~Small update of the two manuals and the slides for "Other work"~~ (done).

Decided not to build: long-run test, firmware as a separate build, many runs from one device set,
readiness gates, Kanban board, Jira release sync, read-only shared dashboard, AI test generation,
MCP server, manual hour logging, SSO/LDAP (for now).

## Getting the code out / deploying

- The work was done in a cloud session; all commits on `main` were pushed on 2026-12-01 (from a git bundle; this cloud session's git proxy
  still returns 403, so new work leaves the same way).
- On deploy run `pnpm db:deploy`. Migrations added recently: `20261130000000_device_library`,
  `20261201000000_device_library_link`, `20261202000000_device_table`,
  `20261203000000_device_table_views`, `20261204000000_print_setup`, `20261205000000_stand_issues`, `20261206000000_case_sets`, `20261207000000_time_reminders`, `20261208000000_other_work`.
- QR stickers point at `PUBLIC_URL` (set it to the address phones can reach; without it the address of the page that printed them is used).
- Optional env: `REPORT_PERIOD_DAYS` (default `7,14,30,90`), `REPORT_DEFAULT_DAYS` (default 30,
  must be in the list; the API refuses to start otherwise), `TOKEN_EXPIRY_DAYS` (default `30,90,365`,
  up to 3650), `TOKEN_DEFAULT_EXPIRY_DAYS` (default 90, must be in the list) and
  `NOTIFICATION_POLL_SECONDS` (default 60, 10–3600), `REMINDER_SWEEP_MINUTES` (default 15, 0 = off)
  and `DEVICE_HELD_REMINDER_DAYS` (default 3).
- The team still has to test with real Jira and real Excel files, try backup/restore
  (`scripts/backup.sh`, `scripts/restore.sh`) and set a backup cron.
