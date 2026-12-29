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
- If `pnpm db:generate` fails because the schema engine cannot be downloaded (offline/proxy), run `PRISMA_SCHEMA_ENGINE_BINARY=/bin/true pnpm db:generate`, then `pnpm --filter @tmt/database build`; apply a new migration SQL by hand with `psql` on a demo database.
- `next build` occasionally fails once with `_global-error … useContext`; run it again.
- Test counts when last green (2026-12-29): shared 933, API unit 1018, API e2e 1230, web 2754, database 37, excel 176;
  lint 0 errors.

## Project skills (use them automatically)

Project skills live in `.claude/skills/`. Before starting work of these kinds, invoke the matching
skill and follow it (they point to the docs instead of repeating them):

| Work                                                         | Skill                                                                                 |
| ------------------------------------------------------------ | ------------------------------------------------------------------------------------- |
| New request or feature idea (before any design)              | `tmt-requirements-analysis`                                                           |
| Package boundaries, new module, ADR-level decision           | `tmt-system-architecture`                                                             |
| Prisma schema, migration, seed, fixtures                     | `tmt-database-engineering`                                                            |
| NestJS code in `apps/api`                                    | `tmt-backend-engineering`                                                             |
| Screens and services in `apps/web`                           | `tmt-frontend-engineering`                                                            |
| Auth, sessions, tokens, roles, permissions, guards, sign-off | `tmt-rbac-security`                                                                   |
| Plans, runs, cases, defects, report export behaviour         | `tmt-test-management-qa`                                                              |
| Writing or fixing tests, test strategy                       | `tmt-automation-testing`                                                              |
| Reports, dashboards, metrics, traceability                   | `tmt-kpi-analytics`                                                                   |
| CI, Docker, env vars, deploy, backup                         | `tmt-release-devops`                                                                  |
| "How does X work", where should this live                    | `pstack-how`                                                                          |
| "What could this break", reviewing a risky change            | `pstack-blast-radius`                                                                 |
| Before saying work is done                                   | `pstack-prove-it-works`                                                               |
| Reading or editing `.ts` / `.tsx` (loads by path)            | `pstack-typescript-best-practices`                                                    |
| Catch-up, plain words, why a decision was made               | `pstack-ketchup`, `pstack-bro`, `pstack-why`                                          |
| Repeated mistakes, writing tests, debugging                  | `pstack-correct`, `pstack-test-behavior-not-implementation`, `pstack-fix-root-causes` |
| Run the real app, screenshots, compare with a mockup         | `verify-tmt` (scratch database; see its SKILL.md)                                     |
| Scripted real-app check (generate once, then reuse)          | `pstack-create-verification-skill`                                                    |
| Non-trivial feature, refactor, redesign (principles)         | `pstack-poteto-mode`                                                                  |

`landing-page-design` and `figma-designer` are reviewed copies of elayadesign/ai-design-skills (MIT) that Claude may pick by itself; their descriptions are narrowed to marketing pages and Figma because they impose their own visual system, and theme B wins for the app. The `pstack-*` skills are reviewed copies of pstack (MIT, `cursor/plugins`) so the team does not depend on
a third-party marketplace; the originals only run when typed by name.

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
  page and put it beside the mockup) and the remaining differences reported. Theme: the app uses the
  "New design" colours since 2026-12-03 (tokens in `apps/web/src/app/globals.css`, details in
  `apps/web/CLAUDE.md` "Theme"); the reference is the claude.ai artifact "TMT list redesign
  mockup", page "New (full redesign)". `docs/mockups/theme-b/` is the older theme B, kept only for
  history (radius, fonts and menu style were kept from it). The Device-under-test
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
the mockup), 8 (QR stickers for stands and devices, stand page for phones, stand problem reports), 7 (device-library leftovers; rename stays "everywhere" with a warning showing where and how many runs), 6.2 and 6.2b (theme variant B matches the approved mockup), 6.3 (grey rows collapse on screen, short in print and Excel), 6 and 6.0 (suite field limit, token expiry choices, My work ranges, step limits, token limit, notification and search sizes and poll interval come from the backend; list page sizes come with each page), 6.1 (shadcn clean-up, exceptions in `docs/conventions.md`), OptionsDTO, device library + Pick from library, menu regrouping, 9 (manuals and slides updated to the new menu, QR pages, devices library and Device under test; 15 slides; "Other work" added), 10a (ⓘ help on every page and the whole app in Thai), 10b (defects card on the Test run page, Reports tab "By build"), 10c (Traceability filters, reusable case sets), 10d (time-based reminders: runs, releases, stand bookings, devices), B13 (Retire / Restore in Device library), B15 ("Other work" requests to technicians), 11 (Test runs menu: all runs of the project in one list, filters, New test run asks for the plan first; Test plans stays the controlled-document menu), 19.1 (compact filter bar with chips + View options at Test runs), 19.2 (Test runs grouped by Topic → Sub topic with counts, runs load when a sub topic opens), 19.3 (same filter bar and View options at Defects). Since 2026-12-02 the owner's "New (full redesign)" design canvas (claude.ai artifact "TMT list redesign mockup") is the design for every list menu: plan `docs/superpowers/plans/2026-12-02-new-design-rollout.md`, rounds R1–R7; R1 done 2026-12-03 (New colours, one-line filter bar with value counts, paging footer at Test runs and Defects); UX audit approved 2026-12-03; R1.5 done 2026-12-03 (menu values from `GET /options`, shared quick views, Defects status pills); R2 done 2026-12-03 (Test runs per board 2A: Group by on the page, one paged list with repeated group headers, row menu); R3a done 2026-12-03 (Defects console per board 3A); R3b done 2026-12-03 (Stands "Needs attention" beside the board, Requests grouped by state); gap round done 2026-12-03 (Test runs avatar/CSV/compact rows, Defects Sort/selection in URL/resizable pane/retest line, Stands bottom sheet on phones); R4 done 2026-12-09 (Test cases per board 1A: filter menus with counts, Owner field and bulk assign, Boundary case type); R4b done 2026-12-10 (defect workflow New → Open → Assigned → In progress → Resolved → Ready for Verification → Closed, fix build required for Ready for Verification, Assigned set by the assignee); R4c done 2026-12-11 (Developer role: works defects, records no results; fixing teams set by the lead in Settings, sending a defect to a team assigns the team lead); team members done 2026-12-07 (teams have members, one Assign… dialog with the team's people first, Fixing team filter on Defects); R5a done 2026-12-12 (My work per board 2B: Activity card with Day/Week/Month, grouped Waiting table with filter and View options; Team per Team board: sortable load table, click a person to filter, Unassigned/Overdue/Person filters, search); R5c done 2026-12-12 (Team page polish: Release as a chip, View options · Group by menu, one-line topic header); R5b done 2026-12-12 (timer: auto-start on untested cases, Pause all timers on the run header, auto-pause after idle minutes with a question on return, waiting time kept apart, totals per run / plan / My work, Log time for time outside cases); R6a done 2026-12-07 (Test plans per board 4A grouped by release with a row menu; Releases grouped by status with builds folding open from the row (owner's choice 1A); Shared steps and Case sets as simple lists per board 4G; also Test cases sortable column titles, a foldable Sections panel (3B), five Defects quick views (2A), Thai relative dates, one-line defect steps); R6b done 2026-12-07 (Devices per board 4C with Lab devices / Library / QR stickers as tabs, one-line filter bar, grouping by kind or status, row menu; Exploratory sessions per board 4D grouped by status with search count and row menu; the "Open" row-menu word fixed in Thai); next R6c (Requirements 4B, Reviews 4E), then R7 (detail pages). Queue items 6 and 7 done 2026-12-15 (Defects "Stuck > N days" view with Who holds them strip, open-age badge, oldest first, group by assignee, N in Settings; Reports › Release summary as the first tab with the quality gate set in Settings, KPI tiles, defects per build, where defects come from, per-build table, Print/PDF and Excel; interpretations in PENDING C12–C15). Product catalog (Products menu) rounds 1 to 5 done, round 6 (Server features) built 2026-12-28 with 6b not reviewed yet; details in `docs/CHECKPOINT.md`. Next in the queue: item 3 (waits for the owner's GUI test layout), then 4, 5, 8 (`docs/mockups/README-queue.md`). Pilot 2027-01-04 to 2027-01-29.

1. **10** (owner chose to do it before B13 and B15, in this order): ~~10a ⓘ help on each page + finish the Thai translation~~ (done), ~~10b defects in the Test run page + latest-results table over several builds~~ (done), ~~10c Traceability filter + reusable case sets~~ (done), ~~10d time-based notifications~~ (done).
2. ~~**B13** "Retire" button in Device library~~ (done).
3. ~~**B15** "Other work" requests to technicians (e.g. make a simulator cable): free-text title, stand optional~~ (done).
4. ~~Small update of the two manuals and the slides for "Other work"~~ (done).

Decided not to build: long-run test, firmware as a separate build, many runs from one device set,
readiness gates, Kanban board (except, decided 2026-12-07: a Board view of Defects after the pilot and the task board of A13), Jira release sync, read-only shared dashboard, AI test generation,
MCP server, manual hour logging, SSO/LDAP (for now).

## Getting the code out / deploying

- The work was done in a cloud session; all commits on `main` were pushed on 2026-12-01 (from a git bundle; this cloud session's git proxy
  still returns 403, so new work leaves the same way).
- On deploy run `pnpm db:deploy`. Migrations added recently: `20261130000000_device_library`,
  `20261201000000_device_library_link`, `20261202000000_device_table`,
  `20261203000000_device_table_views`, `20261204000000_print_setup`, `20261205000000_stand_issues`, `20261206000000_case_sets`, `20261207000000_time_reminders`, `20261208000000_other_work`, `20261209000000_case_owner_boundary`, `20261210000000_defect_statuses`, `20261210000001_defect_statuses_backfill`, `20261211000000_developer_role`, `20261211000001_defect_teams`, `20261212000000_time_tracking`, `20261213000000_defect_team_members`, `20261215000000_defect_stuck_days`, `20261215000001_release_gate`, `20261216000000_suite_default_template`, `20261217000000_suite_gui_test`, `20261217000001_user_run_list_percent`, `20261218000000_attachment_step_index`, `20261221000000_defect_from_step`, `20261222000000_catalog_models`, `20261222010000_server_team`, `20261223000000_catalog_configurations`, `20261224000000_catalog_functions`, `20261225000000_catalog_imports`, `20261225010000_catalog_header_ignored_empty`, `20261226000000_catalog_change_point_values`, `20261226010000_catalog_change_points`, `20261227000000_catalog_app_support_values`, `20261227010000_catalog_app_support`, `20261228000000_attachment_original_by`, `20261229000000_catalog_server_feature_values`, `20261229010000_catalog_server_features`, `20261230000000_catalog_run_unit_values`, `20261230010000_catalog_run_units`, `20261231000000_result_client_key`, `20261231010000_result_undo`, `20261231020000_suite_env_pins`.
- QR stickers point at `PUBLIC_URL` (set it to the address phones can reach; without it the address of the page that printed them is used).
- Optional env: `REPORT_PERIOD_DAYS` (default `7,14,30,90`), `REPORT_DEFAULT_DAYS` (default 30,
  must be in the list; the API refuses to start otherwise), `TOKEN_EXPIRY_DAYS` (default `30,90,365`,
  up to 3650), `TOKEN_DEFAULT_EXPIRY_DAYS` (default 90, must be in the list) and
  `NOTIFICATION_POLL_SECONDS` (default 60, 10–3600), `REMINDER_SWEEP_MINUTES` (default 15, 0 = off), `RESULT_UNDO_SECONDS` (default 10, 3–60, 0 = no Undo button), `RESULT_RETRY_SECONDS` (default 15, 5–600; how often a browser sends a result that is not saved yet again), `TIMER_IDLE_MINUTES` (default 10, 0 = off; minutes without activity before the run timers pause)
  and `TEAM_ASSIGN_MAX_RUNS` (default 200, 1–500; most runs one assignment request of the Team page takes), `DEVICE_HELD_REMINDER_DAYS` (default 3), `DATE_YEARS_AHEAD` (default 10, 1–100; how far the date fields go), `LIST_PAGE_SIZES` (default `25,50,100`) and
  `LIST_DEFAULT_PAGE_SIZE` (default 25, must be in the list).
- The team still has to test with real Jira and real Excel files, try backup/restore
  (`scripts/backup.sh`, `scripts/restore.sh`) and set a backup cron.
