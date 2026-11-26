# Device library (phase 1–2) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Environment lists with a tree device library (any item under any item, every item
typed) and let test run / session environments be picked from it.

**Architecture:** The library is one JSON document on the project (`projects.device_library`),
validated by a shared Zod schema and edited as a whole (PUT), like the lists today. It is created
lazily from `env_dimensions` on first read. Pure tree logic lives in `packages/shared`
(suggestions, respelling, renaming, unlisted values, pick expansion); the API keeps the existing
transaction pattern (`SELECT … FOR UPDATE` on the project row). Values typed outside the library
are no longer added automatically.

**Tech Stack:** Zod, NestJS 12, Prisma 7 (PostgreSQL), Next.js 16, TanStack Query, shadcn/ui, Jest.

**Spec:** `docs/superpowers/specs/2026-11-25-device-under-test-design.md` (sections 1, 2, 3b and
the designer's calls). Phases 3–7 (Device under test table, views, print, Excel, colours) get their
own plan.

## Global Constraints

- Repo, seed, fixtures and tests use neutral names only (ACU-xx, Phone A, Gen 2 …), never real
  product, model or company names.
- Permission to edit the library: `manageDimensions` (lead); reading: `read`.
- Run environments stay `{ label, value }[]`; runs are only rewritten by an explicit rename / map /
  normalize.
- Values typed outside the library are **not** added to it (spec 3b).
- Library labels and values compare with `envKey` (trimmed, single-spaced, case-insensitive).
- UI copy in English (the app is English; Thai translation is a separate backlog item).

## Review Focus

1. A project that never opened the lists (empty `env_dimensions`) → library is `{ types: [], items: [] }`
   and run saving works unchanged. (Task 3 test.)
2. Two items with the same value under different parents (OS "15" under two phones) → suggestions
   and respelling pick the one under the run's chosen ancestor; never merged. (Task 2 test.)
3. Deleting an item that has children or a type still used by items → the PUT is rejected with a
   clear code, not silently orphaned. (Task 1 test.)
4. A run label that matches no type (e.g. "Router" typed freely) → left as typed, listed under
   "Values not in the library", no crash in suggestions. (Task 2 and Task 6 tests.)
5. Picking an item whose child type has several values (phone with OS 15 and 16) → the dialog asks;
   with one value it fills silently. (Task 7 test.)

---

### Task 1: Shared library model, schema and conversion from lists

**Files:**

- Create: `packages/shared/src/logic/device-library.ts`
- Modify: `packages/shared/src/schemas/execution.ts` (add `deviceLibrarySchema`, `renameLibrarySchema`, `mapUnlistedSchema`; keep `renameEnvSchema` shape for reuse), `packages/shared/src/dto.ts`, `packages/shared/src/index.ts`
- Test: `packages/shared/test/device-library.test.ts`

**Interfaces:**

- Produces:
  - `interface LibraryType { id: string; label: string; color: string | null }`
  - `interface LibraryItem { id: string; typeId: string; value: string; parentId: string | null; note: string }`
  - `interface DeviceLibrary { types: LibraryType[]; items: LibraryItem[] }` — array order = display order (siblings in array order).
  - `EMPTY_LIBRARY: DeviceLibrary`
  - `libraryFromDimensions(dims: readonly EnvDimension[]): DeviceLibrary`
  - `libraryProblems(lib: DeviceLibrary): LibraryProblem[]` where `LibraryProblem = { code: 'TYPE_DUPLICATE' | 'TYPE_UNKNOWN' | 'PARENT_UNKNOWN' | 'CYCLE' | 'ITEM_DUPLICATE' | 'VALUE_EMPTY'; id: string }`
  - `deviceLibrarySchema` (Zod; ≤ 200 types, ≤ 5 000 items, label ≤ 60, value ≤ 120, note ≤ 500, ids ≤ 40 chars, colour `#RRGGBB` or null) with `.superRefine` reporting `libraryProblems`.
  - `DeviceLibraryDTO = DeviceLibrary`; `DeviceLibraryInput = z.infer<typeof deviceLibrarySchema>`.
  - ID generation is the client's: `newLibraryId(): string` (`crypto.randomUUID().slice(0, 12)`).

- [ ] **Step 1: Write the failing tests** in `device-library.test.ts`:
  - `libraryFromDimensions` on `[{label:'Adapter type',parent:null,values:[{value:'Gen 2',parent:null},{value:'Gen 3',parent:null}]},{label:'Adapter FW',parent:'Adapter type',values:[{value:'3.4.3',parent:'Gen 2'},{value:'1.16.0',parent:'Gen 3'},{value:'9.9',parent:null}]}]` → types `['Adapter type','Adapter FW']`; item `3.4.3` has parent = item `Gen 2`; `1.16.0` under `Gen 3`; `9.9` (Any) is top-level; ids unique.
  - parent value not found in the parent list → item becomes top-level.
  - `libraryProblems`: duplicate type label (case-insensitive) → `TYPE_DUPLICATE`; item with unknown `typeId` → `TYPE_UNKNOWN`; unknown `parentId` → `PARENT_UNKNOWN`; a→b→a → `CYCLE`; two siblings with same type and same `envKey(value)` → `ITEM_DUPLICATE`; same value under different parents → no problem; blank value → `VALUE_EMPTY`.
  - `deviceLibrarySchema.safeParse` fails with path containing the problem code for each case above.

- [ ] **Step 2: Run** `cd packages/shared && NODE_OPTIONS=--experimental-vm-modules npx jest test/device-library.test.ts` — Expected: FAIL (module not found).

- [ ] **Step 3: Implement** the model, `libraryFromDimensions` (types in list order; items per list in value order; deterministic ids `t1…`, `i1…` so migration output is stable), `libraryProblems`, schema, DTO types and exports.

- [ ] **Step 4: Run** the same command — Expected: PASS.

- [ ] **Step 5: Commit** `feat(shared): device library model, schema and conversion from environment lists`

### Task 2: Shared tree logic (suggest, respell, unlisted, rename, pick)

**Files:**

- Modify: `packages/shared/src/logic/device-library.ts`
- Test: `packages/shared/test/device-library-logic.test.ts`

**Interfaces:**

- Consumes: Task 1 types, `envKey`, `EnvEntryDTO`, `EnvRename`, `EnvRenameError` (from `env-dimensions.ts`).
- Produces:
  - `typeOfLabel(lib, label: string): LibraryType | undefined`
  - `ancestorsOf(lib, itemId: string): LibraryItem[]` (nearest first)
  - `childrenOf(lib, parentId: string | null): LibraryItem[]`
  - `suggestValues(lib, label: string, entries: readonly EnvEntryDTO[]): string[]` — values of items of that type, keeping only items whose ancestors agree with every other entry whose label is an ancestor's type (an ancestor type with no entry, or a blank one, does not filter). Distinct by `envKey`, library order.
  - `respellEntries(entries, lib): { entries: EnvEntryDTO[]; changed: number }` — label → type label; value → matching item value, preferring an item whose ancestors agree with the other entries; nothing added.
  - `unlistedValues(lib, envs: readonly (readonly EnvEntryDTO[])[]): { label: string; value: string; runs: number }[]` — non-blank values whose label has no type, or whose type has no item with that value; grouped by `envKey(label)+envKey(value)`, sorted by label then value.
  - `renameInLibrary(lib, rename: EnvRename): { library: DeviceLibrary } | { error: EnvRenameError }` — list = type label; value = every item of that type with that value (NAME_TAKEN when a renamed item would duplicate a sibling).
  - `expandPick(lib, itemId): { entries: EnvEntryDTO[]; choices: { type: LibraryType; options: LibraryItem[] }[] }` — ancestors (root first) then the item, then for each child type of the item: one value → entry; several → a choice. Descends recursively through single-valued children only.
  - `mergeEntries(current: readonly EnvEntryDTO[], add: readonly EnvEntryDTO[]): EnvEntryDTO[]` — same label (envKey) → value replaced in place; new labels appended.

- [ ] **Step 1: Write the failing tests** with a fixture library: `Type RA → Unit model ACU-01 → {SW ID 1.2.3, SW OD 2.0}`; `Platform Android → {Mobile Phone A → {OS ver 15, OS ver 16}, Mobile Phone B → {OS ver 15, Resolution 1080 x 2400}}`; `Platform iOS → Mobile Phone C → OS ver 26`; `Adapter type Gen 2 → Adapter FW {3.4.3, 5.0.0}`, `Gen 3 → Adapter FW {1.13.12, 1.16.0}`. Cases:
  - `suggestValues(lib,'Mobile',[{label:'Platform',value:'android'}])` → `['Phone A','Phone B']`; with no Platform entry → `['Phone A','Phone B','Phone C']`.
  - `suggestValues(lib,'OS ver',[{label:'Mobile',value:'Phone B'}])` → `['15']`; `suggestValues(lib,'Adapter FW',[{label:'Adapter type',value:'Gen 3'}])` → `['1.13.12','1.16.0']`.
  - `suggestValues(lib,'Router',[])` → `[]`.
  - `respellEntries([{label:'platform',value:' ANDROID '},{label:'mobile',value:'phone a'}],lib)` → `Platform/Android`, `Mobile/Phone A`, `changed: 4`; unknown value `'Phone Z'` stays as typed and library unchanged.
  - `unlistedValues(lib,[[{label:'Mobile',value:'Phone Z'}],[{label:'mobile',value:'phone z'}],[{label:'Router',value:'R-1'}],[{label:'OS ver',value:''}]])` → `[{label:'Mobile',value:'Phone Z',runs:2},{label:'Router',value:'R-1',runs:1}]`.
  - `renameInLibrary` value `OS ver` `15`→`15.0` renames both items; list `Mobile`→`Phone` renames type; renaming value `1.13.12`→`1.16.0` under Gen 3 → `NAME_TAKEN`.
  - `expandPick(lib, idOf('Phone A'))` → entries `Platform Android, Mobile Phone A`, choices `[{type:'OS ver',options:['15','16']}]`; `expandPick(lib, idOf('Phone B'))` → entries `Platform Android, Mobile Phone B, OS ver 15, Resolution 1080 x 2400`, no choices; `expandPick(lib, idOf('ACU-01'))` → `Type RA, Unit model ACU-01, SW ID 1.2.3, SW OD 2.0`.
  - `mergeEntries([{label:'Platform',value:'iOS'},{label:'App',value:'1'}],[{label:'platform',value:'Android'},{label:'Mobile',value:'Phone A'}])` → `Platform Android, App 1, Mobile Phone A`.

- [ ] **Step 2: Run** `NODE_OPTIONS=--experimental-vm-modules npx jest test/device-library-logic.test.ts` — Expected: FAIL.
- [ ] **Step 3: Implement** the functions in `device-library.ts`.
- [ ] **Step 4: Run** — Expected: PASS; also run the whole shared suite `npx jest` — Expected: all pass.
- [ ] **Step 5: Commit** `feat(shared): device library suggestions, respelling, renaming and pick expansion`

### Task 3: Database column and library API

**Files:**

- Create: `packages/database/prisma/migrations/20261130000000_device_library/migration.sql` (`ALTER TABLE projects ADD COLUMN device_library jsonb;`)
- Modify: `packages/database/prisma/schema.prisma` (Project: `deviceLibrary Json? @map("device_library")`)
- Create: `apps/api/src/modules/dimensions/device-library.controller.ts`
- Modify: `apps/api/src/modules/dimensions/dimensions.service.ts`, `dimensions.module.ts`, `apps/api/src/modules/reports/reports.service.ts:317-364`, `apps/api/src/modules/openapi/route-docs.ts:1255-1280`
- Delete: `apps/api/src/modules/dimensions/dimensions.controller.ts`
- Test: `apps/api/test/device-library.e2e-spec.ts` (replaces `env-dimensions.e2e-spec.ts`, delete that file), `apps/api/src/modules/execution/runs.service.spec.ts` (update mocks)

**Interfaces:**

- Consumes: Task 1–2 exports.
- Produces (routes under `/projects/:projectId/device-library`):
  - `GET` (`read`) → `DeviceLibraryDTO`; when `device_library` is null it is built with `libraryFromDimensions(env_dimensions)` and saved in the same transaction.
  - `PUT` (`manageDimensions`, body `deviceLibrarySchema`) → `DeviceLibraryDTO`; activity "Changed the device library (n types, m items)".
  - `GET unlisted` (`read`) → `{ values: { label; value; runs }[] }` from all runs of the project.
  - `POST rename` (`manageDimensions`, body `renameEnvSchema`) → `{ library, updatedRuns, updatedSuites, updatedViews }` (runs, suite templates and saved views as today; error codes unchanged: `ENV_LIST_NOT_FOUND`, `ENV_VALUE_NOT_FOUND`, `ENV_NAME_TAKEN`, `ENV_SAME_NAME`).
  - `POST map` (`manageDimensions`, body `{ label, from, to }` = `mapUnlistedSchema`) → `{ updatedRuns }`: rewrites runs' entries `label/from` → `label/to` (no library change; used to map an unlisted value onto an existing item).
  - `POST normalize-runs` (`manageDimensions`) → `{ updatedRuns }` using `respellEntries` (nothing added).
  - `DimensionsService.canonicalize(tx, projectId, entries)` keeps its signature, now returns `respellEntries(...).entries` and never writes the project.
  - `DimensionsService.libraryOf(db, projectId): Promise<DeviceLibrary>` (lazy conversion) — used by reports for `labelOrder = lib.types.map(t => t.label)`.

- [ ] **Step 1: Write the failing e2e tests** (`device-library.e2e-spec.ts`, following the setup of the deleted env-dimensions spec): GET on a project whose `env_dimensions` has Adapter type/Adapter FW → converted tree, second GET returns identical ids; PUT as tester → 403; PUT with a cycle → 422 with `CYCLE` in the details; saving a run with `{label:'adapter type',value:'gen 2'}` stores `Adapter type / Gen 2` and an unknown value `Gen 9` stays as typed and the library is unchanged; `GET unlisted` lists `Adapter type / Gen 9 / 1`; `POST map {label:'Adapter type',from:'Gen 9',to:'Gen 2'}` → `updatedRuns: 1`; rename value and list behave as before (runs + suite template + saved view counts); project with empty lists → `{types:[],items:[]}`.
- [ ] **Step 2: Run** `cd apps/api && set -a; . ../../.env; set +a; node --max-old-space-size=4096 --experimental-vm-modules --disable-warning=ExperimentalWarning node_modules/jest/bin/jest.js --config jest.e2e.config.js test/device-library.e2e-spec.ts` — Expected: FAIL (404 routes).
- [ ] **Step 3: Implement** migration (apply with psql to `tmt_next_dev` and `tmt_next_test`, then `pnpm db:generate`), service methods, controller, module wiring, reports change, route docs; delete old controller and spec. Keep `env_dimensions` column (read only for conversion).
- [ ] **Step 4: Run** the e2e file, then API unit tests (`NODE_OPTIONS=--experimental-vm-modules npx jest`) and the full e2e suite — Expected: PASS.
- [ ] **Step 5: Commit** `feat(api): device library replaces environment lists; typed values no longer added`

### Task 4: Seed

**Files:**

- Modify: `apps/api/src/scripts/seed.ts:43,349` and the demo data module that exports `DEMO_ENV_LISTS` (rename to `DEMO_DEVICE_LIBRARY`, a `DeviceLibrary` built with neutral names: Type RA → Unit model ACU-01/ACU-02 with SW ID/SW OD; Platform Android/iOS → Mobile Phone A/B/C with OS ver and Resolution; Adapter type Gen 2/3/4 → Adapter FW two values each).

- [ ] **Step 1:** Replace the PUT to `env-dimensions` with `PUT ${projectPath}/device-library` and the new constant; demo run environments use labels/values present in the library.
- [ ] **Step 2: Run** the seed against `tmt_next_dev` (`pnpm --filter @tmt/api seed` as in the README) — Expected: completes; `GET /device-library` returns the tree; `GET unlisted` returns `[]`.
- [ ] **Step 3: Commit** `chore(seed): demo device library`

### Task 5: Web — library API hooks and Device library page (tree editor)

**Files:**

- Modify: `apps/web/src/lib/api/env-dimensions.ts` → rename to `device-library.ts` (hooks `useDeviceLibrary(projectId|null)`, `useSaveDeviceLibrary`, `useUnlistedValues`, `useMapUnlisted`, `useNormalizeRuns`, `useRenameEnv`), `apps/web/src/lib/api/keys.ts` (`qk.deviceLibrary`, `qk.unlistedValues`), `apps/web/src/lib/api/index.ts`
- Create: `apps/web/src/features/settings/device-library-page.tsx`, `apps/web/src/features/settings/device-library-model.ts`
- Delete: `env-lists-page.tsx`, `env-lists-model.ts` and their tests
- Modify: `apps/web/src/app/(app)/projects/[projectId]/settings/environment/page.tsx` (renders the new page), `apps/web/src/components/layout/nav-config.ts` (label `Device library`)
- Test: `apps/web/src/features/settings/device-library-page.test.tsx`, `device-library-model.test.ts`

**Interfaces:**

- Consumes: Task 3 routes; Task 1–2 shared functions.
- Produces: `device-library-model.ts` pure edits used by the page — `addItem(lib, { parentId, typeLabel, value }): DeviceLibrary` (creates the type when the label is new), `removeItem(lib, id)` (refuses when it has children → returns `null`), `moveItem(lib, id, 'up' | 'down')` (among siblings), `moveUnder(lib, id, parentId | null)` (refuses cycles → `null`), `renameType`, `setTypeColor`, `suggestTypes(lib, parentId): string[]` (types of existing siblings first, then all types).

- [ ] **Step 1: Write the failing tests**: model tests for each function (incl. remove with children → null, moveUnder into own descendant → null, addItem with new type label creates type); page test as a lead: tree shows `Adapter type Gen 2 › Adapter FW 3.4.3`; "Add item" at root with type `Adapter type` and value `Gen 4` → PUT body contains the new item; "Add under" on `Gen 4` with type `Adapter FW` value `3.12.3` → PUT with `parentId` = Gen 4's id; "Move under…" moves an item; delete of an item with children is disabled with tooltip; viewer sees no edit buttons; rename of a value calls `POST rename` with `{kind:'value', list, from, to}`.
- [ ] **Step 2: Run** `pnpm -s turbo run test --filter=@tmt/web -- device-library` — Expected: FAIL.
- [ ] **Step 3: Implement** the page: tree list (indent per depth, type chip + value, per-item menu: Add under, Rename, Move up/down, Move under…, Delete), "Add item" at root, type combobox using `suggestTypes` (free text allowed), save on each change via `useSaveDeviceLibrary` with optimistic update; type list section with colour picker (`<input type="color">` + clear). Moving is by menu actions (designer's call: drag-and-drop deferred, no DnD library in the app).
- [ ] **Step 4: Run** the web tests — Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): device library page replaces environment lists`

### Task 6: Web — "Values not in the library"

**Files:**

- Modify: `apps/web/src/features/settings/device-library-page.tsx`
- Test: `apps/web/src/features/settings/device-library-page.test.tsx`

**Interfaces:**

- Consumes: `useUnlistedValues`, `useMapUnlisted`, `addItem`.

- [ ] **Step 1: Write the failing test**: with `GET unlisted` → `[{label:'Mobile',value:'Phone Z',runs:2},{label:'Router',value:'R-1',runs:1}]` a lead sees a section "Values not in the library (2)"; "Add to library" on Phone Z opens a dialog with "Put under" (tree select, default root) → PUT contains item `Mobile/Phone Z` under the chosen parent; "Same as…" on Phone Z choosing `Phone A` → `POST map {label:'Mobile',from:'Phone Z',to:'Phone A'}`; selecting both rows and "Add selected" adds both at root; non-leads see the list without buttons.
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** the section and dialogs; the list refetches after each action.
- [ ] **Step 4: Run** — Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): add or map values that are not in the device library`

### Task 7: Web — suggestions and "Pick from library" in the environment editor

**Files:**

- Modify: `apps/web/src/features/plans/env-editor.tsx` (suggestions via `suggestValues`, labels from `lib.types`)
- Create: `apps/web/src/features/plans/pick-from-library-dialog.tsx`
- Modify: `apps/web/src/features/sessions/sessions-page.test.tsx` (fixtures: mock `GET …/device-library`)
- Test: `apps/web/src/features/plans/env-editor.test.tsx`, `apps/web/src/features/plans/pick-from-library-dialog.test.tsx`

**Interfaces:**

- Consumes: `useDeviceLibrary`, `suggestValues`, `expandPick`, `mergeEntries`.
- Produces: `PickFromLibraryDialog({ open, onClose, onPick(entries: EnvEntryDTO[]) })`.

- [ ] **Step 1: Write the failing tests**: env-editor with rows `Platform Android`, `Mobile ''` offers `Phone A`, `Phone B` for Mobile; "Pick from library" button opens the dialog (hidden when the library is empty); ticking `Phone B` and `ACU-01` then "Add" calls `onChange` with merged rows `Platform Android, Mobile Phone B, OS ver 15, Resolution 1080 x 2400, Type RA, Unit model ACU-01, SW ID 1.2.3, SW OD 2.0` (existing rows kept, same labels replaced); ticking `Phone A` shows a select "OS ver" with 15 / 16 and "Add" is disabled until chosen; picking two items of the same type (Phone A and Phone B) shows the message "Pick one Mobile per run" and disables "Add".
- [ ] **Step 2: Run** — Expected: FAIL.
- [ ] **Step 3: Implement** dialog (tree with checkboxes, search box filtering by value, choices section from `expandPick`) and wire it into `EnvEditor` (used by new-run, run edit and session forms).
- [ ] **Step 4: Run** web tests — Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): pick a run environment from the device library`

### Task 8: Verification and docs

- [ ] **Step 1: Run** shared, database, excel, API unit, API e2e and web suites; `pnpm -s turbo run lint`; `pnpm -s turbo run build` — Expected: all pass, 0 lint errors.
- [ ] **Step 2: Browser check** (API `node dist/main.js` :4000, web `npx next start -p 3000`, seeded DB, `demo.lead`): Device library page shows the demo tree; add `Gen 4 → Adapter FW 3.12.3`; new run → Pick from library → Gen 4 / 3.12.3 fills two rows; type `Gen 9` and save; library page lists it under "Values not in the library"; map it to Gen 2. No page errors (screenshot to scratchpad).
- [ ] **Step 3:** Update project docs `claude/TMT_refactor_status.md` and `claude/TMT_roadmap.md` (Projects tool) with the new section and HEAD.
- [ ] **Step 4: Commit** any fixes `fix: …` and the plan checkboxes.
