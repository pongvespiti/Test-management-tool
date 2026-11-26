# Test plan table (round 1) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each plan gets its own editable test plan table (topics, sub-topic rows, all columns, grey "not tested", pictures, optional suite link with generated values), created on first open from today's generated rows or copied from another step; test runs get a Report Doc No.; the built-in test plan Excel follows the table.

**Architecture:** New tables `test_plan_topics` / `test_plan_rows` and a `test-plan` API module (load with lazy conversion, CRUD, move, copy). Generated values (device, PIC, result, Doc No.) are computed at read time for linked rows and only fill empty cells. `report-data.ts` builds `${table:topics.*}` from the table; the old generated rows become the seed.

**Tech Stack:** Prisma 7 + SQL migration, NestJS, Zod (`@tmt/shared`), Next.js + TanStack Query, ExcelJS.

**Spec:** `docs/superpowers/specs/2026-11-24-test-plan-document-design.md` (round 1 = Decided 1–7, 14 partly; sign-off, cell comments, print and compare are rounds 2–4).

## Global Constraints

- No company names, real model names or real person names in code, seed or tests.
- Every route in `apps/api/src/modules/openapi/route-docs.ts`; activity log + `markReviewsChanged(tx, {topics: ['@plan'] …})` inside the transaction of every table edit.
- Editing refused on completed plans (409 `PLAN_LOCKED`, via `lockEditablePlan`); permission `editReports`.
- Copy only into an empty table (409 `TEST_PLAN_NOT_EMPTY`); Result and review marks are not copied.
- Numbering: topic n = position (1…); row = `n.m` by position; never stored.
- Plan Doc No.: the create form no longer pre-fills a suggested number.

## Review Focus

1. Opening the Test plan tab twice at once on a plan without rows must not create the rows twice (conversion under the plan row lock).
2. Deleting the last row of a topic keeps the topic (empty topic shows "+ sub-topic").
3. A linked suite whose runs were all deleted: generated values become empty, typed values stay.
4. Copy from a plan of another project → 404 `PLAN_NOT_FOUND`.
5. Moving the first row up moves it to the end of the previous topic; moving the first topic up is a no-op (200, unchanged).

---

### Task 1: Shared contracts

**Files:** `packages/shared/src/schemas/test-plan.ts` (new), `dto.ts`, `index.ts`, `schemas/execution.ts`, `enums.ts`; test `packages/shared/test/test-plan.test.ts`.

**Produces:**

- `ATTACHMENT_ENTITY_TYPES` += `'plan_row_env' | 'plan_row_device'`.
- Schemas: `testPlanTopicSchema {name: requiredLine(200)}`, `createTestPlanRowSchema {topicId: idSchema, subTopic?: line(300)}`,
  `updateTestPlanRowSchema` (all optional: `subTopic`, `purpose`, `category`, `environment`, `device`, `pic`, `result`, `docNo`, `remark` as `optionalText(4000)`/strings, `notTested: boolean`, `suiteIds: idSchema[] ≤ 50`; `''` = use generated for device/pic/result/docNo),
  `moveSchema {direction: 'up'|'down'}`, `copyTestPlanSchema {fromPlanId: idSchema}`.
- `createRunSchema`/`updateRunSchema`/`duplicateRunSchema` += `reportDocNo: optionalLine(60)`; `RunDTO.reportDocNo: string`.
- DTOs (replace `TestPlanRowDTO` / `TestPlanFormDTO`):
  `TestPlanItemDTO {id; no: string; subTopic; purpose; category; environment; device; pic; result; docNo; remark; notTested; suiteIds: number[]; generated: {device; pic; result; docNo}; shown: {device; pic; result; docNo}; pictures: {environment: AttachmentDTO[]; device: AttachmentDTO[]}; runs: number}`,
  `TestPlanTopicDTO {id; no: string; name; rows: TestPlanItemDTO[]}`,
  `TestPlanDocDTO {topics: TestPlanTopicDTO[]; suites: {id; name; topic: string|null}[]}`.
- `shownValue(typed: string, generated: string): string` (typed if non-blank else generated).

- [ ] Test `shownValue` and the schemas (blank `subTopic` allowed on update? no: `requiredLine` when present), `reportDocNo` accepted; build shared; commit.

### Task 2: Database

**Files:** `packages/database/prisma/schema.prisma`, migration `20261128000000_test_plan_table`, `src/tables.ts`.

- `test_plan_topics` (id, plan_id → test_plans cascade, name, sort_order int, created/updated_at).
- `test_plan_rows` (id, topic_id → topics cascade, plan_id → test_plans cascade, sort_order, sub_topic, purpose, category, environment, device, pic, result, doc_no, remark — TEXT default '', not_tested bool default false, suite_ids int[] default '{}', updated_by_id → users set null, created/updated_at).
- `test_runs.report_doc_no TEXT NOT NULL DEFAULT ''`; enum `attachment_entity_type` += `plan_row_env`, `plan_row_device`.
- [ ] Apply to dev + test DBs, generate, schema-contract test passes, commit.

### Task 3: API test plan module

**Files:** `apps/api/src/modules/test-plan/` (`test-plan.module.ts`, `test-plan.controller.ts`, `test-plan.service.ts`, `generated.ts`), `app.module.ts`, `templates/report-data.ts` (export `seedTestPlanRows`), `templates/plan-export.service.ts` (drop `testPlanForm`), `templates/templates.controller.ts` (drop `GET :planId/test-plan`), `collab/entities.queries.ts` (`plan_row_*` → row's plan, permission `editReports`, locked by completed plan), route-docs; test `apps/api/test/test-plan-table.e2e-spec.ts`.

**Routes** (`/projects/:projectId/plans/:planId/test-plan`): `GET` (read; converts when the plan has no topics), `POST topics` `{name}`, `PATCH topics/:topicId`, `DELETE topics/:topicId`, `POST topics/:topicId/move`, `POST rows`, `PATCH rows/:rowId`, `DELETE rows/:rowId`, `POST rows/:rowId/move`, `POST copy` — writes need `editReports`.

**Produces:** `loadTestPlan(db, plan): Promise<TestPlanDocDTO>`; `generatedFor(row, runs, notes): {device, pic, result, docNo}` in `generated.ts` (device / PIC / result as today's seed rows; Doc No. = first linked suite name or its topic whose own summary notes have a Doc No.).

- [ ] e2e: first GET converts (topics from Suite.topic / suite name, one row per suite, purpose/category/overrides copied, `suiteIds` set); second GET returns the same ids; rename topic; add / edit / move / delete rows (numbers re-flow, `1.2` → `1.1`); not-tested flag; unlink suite → generated blank; copy into empty plan (Result blank) and 409 into non-empty; 409 on completed plan; 403 viewer, 200 manager; picture upload to `plan_row_env`.
- [ ] Implement, e2e green, commit.

### Task 4: Runs Report Doc No. and exports

**Files:** `execution/runs.service.ts`, `execution.mapper.ts`, `packages/excel/src/export/report-data.ts` + `placeholders.ts` (`run.docNo`, topic fields `environment`, `notTested`), `templates/report-data.ts` (topics from the table; `${report.status}` for the whole plan over table rows linked to suites), `templates/test-plan-xlsx.ts` (column Test environment after Test category, grey fill `FFD9D9D9` on not-tested rows, pictures of both slots placed in their cells), web `placeholder-info.ts`.

- [ ] e2e: run create/update with `reportDocNo`; `${run.docNo}` rendered; test-plan.xlsx has "Test environment" header, a grey row, and an image in the drawing; commit.

### Task 5: Web

**Files:** `apps/web/src/lib/api/test-plan.ts` (hooks), `features/plans/test-plan-form.tsx` (rewrite), `features/plans/test-plan-cell-dialog.tsx` (new), run forms (`Report Doc No.` field), plan form (no Doc No. pre-fill), tests `test-plan-form.test.tsx`.

- Table as the mockup option 1: rowspan topic cells with "+ sub-topic", rename topic, row tools (↑ ↓, Not tested in this step, Link suites, Delete), click a cell → dialog for that row (all fields; device / PIC / result / Doc No. show the generated value as placeholder with "Use generated"; picture upload / remove for Test environment and Device), tags _generated_ / _typed_ / _no test run_, grey rows, "+ Topic", "Copy from step …" when empty (select of the project's other plans, default the latest earlier one).
- Review bar and comments card of `@plan` stay above / below the table.
- [ ] Web tests: renders numbering and grey row; edit PIC sends PATCH; move sends POST move; copy button only when empty; viewer sees no tools; commit.

### Task 6: Verify and deliver

- [ ] `pnpm test`, API e2e, lint, build; browser check on the seeded DB; update project docs; zip.
