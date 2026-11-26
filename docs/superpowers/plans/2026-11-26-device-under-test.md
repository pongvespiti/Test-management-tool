# Device under test table — implementation plan (phases 3–7)

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** The Device under test cell of a test plan row becomes an editable table (design §3–§6).
**Spec:** `docs/superpowers/specs/2026-11-25-device-under-test-design.md` (approved 2026-11-25).
**Tech Stack:** NestJS 12, Prisma 7, Zod, Next.js 16, TanStack Query, Jest.

## Rounds (each ends tested, committed and reported)

| Round | Design part       | Delivers                                                                                                         |
| ----- | ----------------- | ---------------------------------------------------------------------------------------------------------------- |
| R1    | §3 table + editor | stored/generated table, editor dialog, quick edit, view A on screen and in print                                 |
| R2    | §4 views          | B / C / D / F, per-user choice + project default, row limits + "Show all" panel, collapse                        |
| R3    | §5 print          | page setup panel saved per plan, styles formal / A / B / C / D / F, page breaks                                  |
| R4    | §5 Excel          | DONE: sub-columns with per-row sub-headers, same page setup, styles formal / A / C (B, D, F fall back to formal) |
| R5    | §6 colours        | project colours, preset palette, contrast warning                                                                |

R2–R5 get their own detailed task list when they start; this file details R1.

## Global constraints

- Neutral names only in code, seed and tests.
- Table edits go through `TestPlanService.edit()` (signatures cleared, reviews marked changed).
- Cell comments keep the anchor `row:<id>:device`.
- Shared types and logic in `packages/shared`; API calls only in `apps/web/src/services`.

## R1 review focus

1. A row with typed text and no table still shows the text; "Turn into a table" gives one row per line.
2. Reset to values from runs removes the stored table (generated again, badge "from runs").
3. Merge: a cell merges down only while its value repeats **and** the cell to its left merged.
4. Comparing with another step marks a changed table as changed (`shown.device` = table text).
5. Copy from step copies stored tables.

### Task 1: Shared model

- `DeviceTable = { columns: { label; typeId: string | null }[]; rows: string[][] }`, `deviceTableSchema`
  (≤ 20 columns, ≤ 300 rows, header ≤ 100, cell ≤ 200, every row as wide as the columns).
- Logic `device-table.ts`: `deviceTableFromRuns(runs, library)` (latest run per environment, identical rows once,
  columns in library type order then first-seen), `deviceTableFromText(text)`, `deviceTableText(table)`,
  `mergeSpans(table)`, `isEmptyTable`.
- Tests first.

### Task 2: Database + API

- Migration `20261202000000_device_table`: `test_plan_rows.device_table jsonb`, `device_table_by_id`, `device_table_at`.
- `updateTestPlanRowSchema.deviceTable` (`null` = back to runs); saving a table clears the typed text.
- DTO: `deviceTable`, `generatedDeviceTable`, `deviceTableEdited { by, at }`; `shown.device` = table text when a
  table is stored, else typed text, else generated text.
- Copy from step copies the table. e2e tests.

### Task 3: Web view A + quick edit

- `DeviceTableView` (merged cells, formal variant for print), badges "from runs" / "edited by …".
- Double-click a value → input; Enter saves, Esc cancels (editors only).

### Task 4: Editor dialog

- Grid of cells; add / delete rows; add / delete / move columns; header from library types or typed; value
  suggestions from the library filtered by the cells to the left; Fill from test runs; Pick from library (one row
  per pick); Turn text into a table; Reset to values from runs.

### Task 5: Verify, review, commit, report

## R2 — views (started 2026-11-26)

### R2 review focus

1. F: a pair with no matching run shows "—"; several runs → the worst result wins (NOT PASS > IN PROGRESS > NOT STARTED > PASS).
2. Limits come from the project settings (DTO), never from web constants; "Show all" opens the side panel, the plan stays.
3. A user's view choice is saved on the server and follows the user; with none saved the project default applies.
4. Collapse all is per browser (localStorage, guarded).

### Task R2.1 Shared

- `DEVICE_TABLE_VIEWS` (A B C D F), `DeviceTableSettings` + `DEFAULT_DEVICE_TABLE_SETTINGS` + schema.
- Logic: `columnGroups` (top-level library branch of each column), `defaultAxes`, `deviceMatrix` (F), `deviceTree` (D),
  `deviceCards` (B), `headerGroups` (C), `tableSummary`, `filterTable`, `combineRows` (every combination).

### Task R2.2 Database + API

- `projects.device_table_settings jsonb`, `users.device_table_view text`; ProjectDTO.deviceTableSettings (defaults
  filled), project update accepts it (lead); MeDTO.preferences; `PUT /auth/me/preferences`.
- TestPlanItemDTO.deviceRuns `{ code, environment, result }` of the linked runs (latest per environment).

### Task R2.3 Web

- View switch above the test plan table, views B C D F, limits + "Show all" side panel (search, filter by column,
  group by column), "Collapse all", Settings card (default view + limits), Pick from library: every combination /
  one row per item.

### Task R2.4 Verify, commit, report — then R3 starts.

## R2 — done 2026-11-26 (commit "Device under test views B/C/D/F …")

## R3 — print page setup (done 2026-11-26)

- `test_plans.print_setup jsonb` (migration `20261204000000_print_setup`), `printSetupSchema` + defaults in shared,
  `PUT …/test-plan/print-setup` (writePlans; presentation only, allowed on completed plans; breaks of other plans dropped).
- Print page: Page setup panel (paper, orientation, margins, scale, title/Doc No. every or first page, signature boxes
  first / every / last, repeat header, page numbers via `@page @bottom-right`, long rows continue or move, new page per
  topic, Device under test style formal / A / B / C / D / F), "Page break" toggles before rows, fit to width by `zoom`
  measured against the printable width.
- Checked with a real PDF (Chromium): 3 pages with 2 manual breaks, header and signatures repeated, "Page x / 3".
- Known limit: a topic cell spanning a page break is not repeated on the next page (browser table rule).

## Round 3.5: look matches the approved mockup (done 2026-11-26)

Views A-D restyled (`device-table-format.tsx`: type dot, monospace pills for versions, spaced
resolution, platform after a phone's name; B cards with the unit side in the header; D tree with
guide lines), footer `device-table-footer.tsx` (from runs / edited by + Reset, summary, Collapse per
row), editor as a seamless grid (`device-suggest-input.tsx`: suggestions with details and "Use
typed", drag to reorder, library / own-column dots, Attach picture in the toolbar).

Still different from the mockup: group names in C come from the library's top-level type (the
mockup says UNIT / MOBILE; needs a group name on the type), the footer says "Type 1 · Platform 3 ·
3 rows" (not "3 devices · 1 unit"), dot colours are per type or automatic (per value in R5), a deep
tree (D) is denser than the mockup example.
