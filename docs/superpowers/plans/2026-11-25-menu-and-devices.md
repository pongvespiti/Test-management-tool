# Menu regrouping and one Devices menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Regroup the project menu into six groups, merge Devices and Device library into one Devices
menu whose lab devices link to library items, and tidy the related pages.

**Architecture:** Lab devices get a nullable `library_item_id` pointing into the project's device
library JSON; linking helpers live in `packages/shared` and the API computes the model path. The
menu is pure config (`nav-config.ts`) driven by permissions; moved pages keep their URLs or redirect.

**Tech Stack:** NestJS 12, Prisma 7 (PostgreSQL), Next.js 16, TanStack Query, shadcn/ui, Jest, Playwright (checks).

**Spec:** `docs/superpowers/specs/2026-11-25-menu-and-devices-design.md`

## Global Constraints

- Neutral names only in repo, seed, fixtures and tests (ACU-xx, Phone A …).
- Groups and items exactly: Overview: Dashboard · Reports | Testing: My work · Test plans · Exploratory · Defects | Planning: Releases · Team | Lab: Devices · Test stands | Library: Test cases · Requirements · Shared steps · Case reviews | Project settings: Members · Suites & fields · Settings.
- Thai labels: Overview ภาพรวม, Testing งานทดสอบ, Planning วางแผน, Lab แล็บ, Project settings ตั้งค่าโปรเจกต์, Case reviews รีวิวเทสต์เคส.
- Team only with `viewTeam`; Suites & fields only with `manageSuites`; Settings only with `manageMembers`, `manageTemplates` or `manageIntegrations`.
- Permissions unchanged: library `manageDimensions`; lab devices `writeDevices` / `deleteDevices`.
- Every old URL keeps working (redirect when the page moved).
- Device `kind` stays required.

## Review Focus

1. A device whose model text matches two model-level items, or only an OS value → stays unlinked ("Not in the library"), never guessed. (Task 1 test.)
2. A library save that removes an item linked to a device → device keeps its model text, link cleared, no 500. (Task 1 test.)
3. A tester opening `/settings/environment` or `/reports?tab=workload` from an old bookmark → lands on Devices › Library / the default Reports tab, no 404. (Tasks 2 and 5 tests.)
4. A viewer or tester → sees no Settings or Suites & fields menu items but can still open those URLs read-only. (Task 4 test.)
5. New test run dialog at 390 px and 700 px viewport → no horizontal overflow. (Task 6 check.)

---

### Task 1: Lab devices linked to the library (shared + API)

**Files:**

- Modify: `packages/shared/src/logic/device-library.ts` (helpers), `packages/shared/src/schemas/devices.ts`, `packages/shared/src/dto.ts` (`DeviceDTO`)
- Create: `packages/database/prisma/migrations/20261201000000_device_library_link/migration.sql` (`ALTER TABLE devices ADD COLUMN library_item_id text;`)
- Modify: `packages/database/prisma/schema.prisma` (Device: `libraryItemId String? @map("library_item_id")`), `apps/api/src/modules/devices/devices.service.ts`, `devices.module.ts` (import DimensionsModule), `apps/api/src/modules/dimensions/dimensions.service.ts` (`replace` clears links to removed items)
- Test: `packages/shared/test/device-library-link.test.ts`, `apps/api/test/devices.e2e-spec.ts` (extend)

**Interfaces:**

- Produces (shared):
  - `itemPath(lib, itemId: string): string | null` — values from the top item down joined with `›` (e.g. `Android › Phone A`); null when the item does not exist.
  - `linkCandidate(lib, modelText: string | null): LibraryItem | null` — the only item that has at least one child and whose value matches `envKey(modelText)`; null when none or several.
  - `osSuggestions(lib, itemId: string): string[]` — distinct values of items below the item whose type label (envKey) contains `os`, `fw`, `firmware` or `version`, library order.
  - `createDeviceSchema`/`updateDeviceSchema` gain `libraryItemId: z.string().trim().max(40).nullable().optional()`.
  - `DeviceDTO` gains `libraryItemId: string | null` and `modelPath: string | null` (path when linked and the item exists).
- Produces (API): creating / updating with an unknown `libraryItemId` → 422 `UNKNOWN_LIBRARY_ITEM`; `GET /devices` links unlinked devices whose `linkCandidate` is unique (saved, inside a transaction with the project row lock); library `PUT` sets `library_item_id = null` for devices pointing to removed items (same transaction).

- [x] **Step 1: Write the failing shared tests**: library `Platform Android → Mobile Phone A → OS ver 15 / Resolution 1080 x 2400; Mobile Phone B (no children); Type RA → Unit model Model A → FW version 1.0.0; OS ver 15 also under iOS → Phone C`. `itemPath(lib, id('Phone A'))` → `'Android › Phone A'`; `linkCandidate(lib, ' phone a ')` → Phone A; `linkCandidate(lib, 'Phone B')` → null (no children); `linkCandidate(lib, '15')` → null; with two model-level items named `Phone A` → null; `osSuggestions(lib, id('Phone A'))` → `['15']`; `osSuggestions(lib, id('Model A'))` → `['1.0.0']`.
- [x] **Step 2: Run** `cd packages/shared && NODE_OPTIONS=--experimental-vm-modules npx jest test/device-library-link.test.ts` — Expected: FAIL.
- [x] **Step 3: Implement** the helpers, schema fields, DTO fields; build shared.
- [x] **Step 4: Write the failing e2e cases** in `devices.e2e-spec.ts`: after `PUT device-library` with Phone A (with an OS child) and an existing device with model `phone a`, `GET /devices` returns it with `libraryItemId` = Phone A's id and `modelPath` `Android › Phone A`; create with `libraryItemId: 'nope'` → 422 `UNKNOWN_LIBRARY_ITEM`; update `libraryItemId: null` keeps model text; library PUT without Phone A → device `libraryItemId` null, `modelPath` null, model text kept.
- [x] **Step 5: Run** the e2e file — Expected: FAIL. Apply the migration with psql to dev and test DBs, `db:generate`, build database.
- [x] **Step 6: Implement** the service changes; run the devices and device-library e2e files, API unit tests — Expected: PASS.
- [x] **Step 7: Commit** `feat: lab devices link to the device library`

### Task 2: One Devices page with Library and Lab devices tabs

**Files:**

- Modify: `apps/web/src/features/devices/devices-page.tsx` (tabs; `?tab=library|lab`, default `lab`), `device-form.tsx` (model picker from library + OS suggestions), `apps/web/src/lib/routes.ts` (`devices(projectId, tab?)`), `apps/web/src/app/(app)/projects/[projectId]/settings/environment/page.tsx` (redirect to `/projects/:id/devices?tab=library`)
- Modify: `apps/web/src/features/settings/device-library-page.tsx` (export a body without the page header for use in the tab: `DeviceLibraryPanel`)
- Test: `apps/web/src/features/devices/devices-page.test.tsx`

**Interfaces:**

- Consumes: `DeviceDTO.libraryItemId/modelPath`, `osSuggestions`, `flattenLibrary`, `addItem`, `useDeviceLibrary`, `useSaveDeviceLibrary`.

- [x] **Step 1: Write the failing tests**: page shows tabs "Lab devices" and "Library"; `?tab=library` shows the tree; lab table shows `Android › Phone A` for a linked device and a "Not in the library" badge plus "Link to…" for an unlinked one (tester); "Link to…" → PATCH body `{ libraryItemId: <Phone A id> }`; add form: choosing model `Android › Phone A` from the "Model" select offers `15` in the "Current OS" suggestions and POST body has `libraryItemId`; viewer sees no Link button; "Add to the library" visible to leads only (adds the model text as an item, choosing where, then links).
- [x] **Step 2: Run** `pnpm -s turbo run test --filter=@tmt/web -- devices-page` — Expected: FAIL.
- [x] **Step 3: Implement**; the settings/environment route redirects with `redirect()`.
- [x] **Step 4: Run** — Expected: PASS.
- [x] **Step 5: Commit** `feat(web): Devices menu with Library and Lab devices tabs`

### Task 3: Lab counts in "Pick from library"

**Files:**

- Modify: `apps/web/src/features/plans/pick-from-library-dialog.tsx`, `env-editor.tsx` (pass devices)
- Test: `apps/web/src/features/plans/env-editor.test.tsx`

- [x] **Step 1: Write the failing test**: with `GET /projects/3/devices` returning two devices linked to Phone B (one `available`, one `in_use`), the row `Mobile Phone B` shows `2 in lab · 1 free`; rows without devices show nothing; viewers without device access (empty list) show nothing.
- [x] **Step 2: Run** — Expected: FAIL.
- [x] **Step 3: Implement** using `useDevices(projectId)` (existing hook) and counting by `libraryItemId`.
- [x] **Step 4: Run** — Expected: PASS.
- [x] **Step 5: Commit** `feat(web): show lab devices in Pick from library`

### Task 4: Menu regrouping, Case reviews, Import button

**Files:**

- Modify: `apps/web/src/components/layout/nav-config.ts` (`projectNav(projectId, can: (p: Permission) => boolean)`), `app-sidebar.tsx` (pass `project.can`), `apps/web/src/lib/i18n/th.ts`, reviews page title (`app/(app)/projects/[projectId]/reviews/page.tsx` metadata and page header), Test cases page header (button "Import from Excel" → `routes.import(projectId, { suite })` for `import` permission)
- Test: `apps/web/src/components/layout/nav-config.test.ts`, test cases page test (button)

**Interfaces:**

- Produces: `projectNav(projectId: number, can: (permission: string) => boolean): NavSection[]`; `navSections(projectId, isAdmin, can, isTechnician)` (replaces `showTeam`).

- [x] **Step 1: Write the failing tests**: for a lead (`can` → true) section titles `['Overview','Testing','Planning','Lab','Library','Project settings']` and items exactly as Global Constraints; for a tester no Team, no Suites & fields, no Settings, Members present; for a manager Team present; Reviews label is `Case reviews`; `Import from Excel` not in the menu; `Settings` item `also` covers `/settings/templates` and `/settings/integrations`; Devices item `also` covers `/settings/environment`. Test cases page shows the Import button for testers and not for viewers.
- [x] **Step 2: Run** — Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** web tests — Expected: PASS.
- [x] **Step 5: Commit** `feat(web): regroup the project menu`

### Task 5: Settings tabs and Reports without Workload

**Files:**

- Create: `apps/web/src/app/(app)/projects/[projectId]/settings/layout.tsx` and `apps/web/src/features/settings/settings-tabs.tsx` (tab bar General · Report templates · Integrations, links; hidden on `/settings/suites`)
- Modify: `apps/web/src/features/reports/reports-page.tsx` (remove the Workload tab; unknown `tab` → default), delete `workload-tab.tsx` if nothing else uses it (Team page keeps `workload.tsx`)
- Test: `apps/web/src/features/settings/settings-tabs.test.tsx`, `apps/web/src/features/reports/reports-page.test.tsx`

- [x] **Step 1: Write the failing tests**: settings tabs render three links with the current one `aria-current="page"`; Reports has no "Workload" tab; `?tab=workload` shows the default (Trend) tab.
- [x] **Step 2: Run** — Expected: FAIL.
- [x] **Step 3: Implement.**
- [x] **Step 4: Run** — Expected: PASS.
- [x] **Step 5: Commit** `feat(web): settings tabs; workload only on the Team page`

### Task 6: Dialogs fit narrow screens

**Files:**

- Modify: `apps/web/src/app/globals.css` (rule below 1000 px viewport: `[data-slot='dialog-content'] { max-width: calc(100vw - 2rem) !important }`)
- Check: Playwright script in the scratchpad

- [x] **Step 1: Check first (RED)**: Playwright on the seeded build, viewport 700×900 and 390×844, open Test plan → New test run; assert `dialog.boundingBox().x >= 0` and right edge ≤ viewport width. Expected now: fails at 700.
- [x] **Step 2: Implement** the CSS rule.
- [x] **Step 3: Re-run the check** — Expected: passes at both widths; screenshots saved.
- [x] **Step 4: Commit** `fix(web): dialogs never wider than the screen`

### Task 7: Verification and docs

- [x] **Step 1:** shared, database, excel, API unit, API e2e, web suites; lint; build — Expected: all pass, 0 lint errors.
- [x] **Step 2: Browser check** (seeded DB, lead, tester, viewer): menu groups per role; Devices tabs; link a device; old URLs `/settings/environment` and `/reports?tab=workload`; no page errors.
- [x] **Step 3:** Update project doc `claude/TMT_device_library_status.md` (menu section) and commit.
