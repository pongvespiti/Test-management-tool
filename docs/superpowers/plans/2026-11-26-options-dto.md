# Options DTO Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use `- [ ]`.

**Goal:** The web reads data lists and limits from `GET /options` instead of fixing them.
**Architecture:** Shared `OptionsDTO` + constants; NestJS `OptionsModule` builds it from shared enums, schema limits and `AppConfig`; web `services/options.ts`.
**Tech Stack:** NestJS 12, Zod, Next.js 16, TanStack Query, Jest.
**Spec:** `docs/superpowers/specs/2026-11-26-options-dto-design.md`

## Global Constraints

- No list or limit in the web for data the backend owns; labels/colours stay in the web.
- Env `REPORT_PERIOD_DAYS` (comma list, default `7,14,30,90`), `REPORT_DEFAULT_DAYS` (default 30, must be in the list).
- `services/` is the only place that calls the API.

## Review Focus

1. Options still loading → selects disabled, no crash. (Task 3 tests.)
2. Env `REPORT_DEFAULT_DAYS` not in `REPORT_PERIOD_DAYS` → API refuses to start with a clear message. (Task 1 test.)
3. Technician account → `/options` allowed. (Task 2 test.)

### Task 1: Shared DTO, constants, config

- Shared: `OptionsDTO`; `TEST_PLAN_RESULTS` (shared logic), `MAX_ENV_ROWS = 80` used by the env zod schemas; `CASE_STATUS_CHOICES`, `FIELD_TYPES`, `CASE_TEMPLATES` from existing enums.
- API `AppConfig`: `reportPeriodDays: number[]`, `reportDefaultDays: number` (env schema validates). Test: app-config spec.

### Task 2: `GET /options`

- `OptionsModule` (controller + service), `@TechnicianAllowed`, signed-in. e2e: lead and technician get the DTO with env values; anonymous 401. Route docs entry.

### Task 3: Web

- `services/options.ts` `useOptions()` (staleTime Infinity, key `qk.options`). Replace: test-plan-row-dialog RESULTS, report periods (`parseDays(value, periods)`), run-form `CASE_STATUS_CHOICES`, suite `FIELD_TYPE_OPTIONS` values, case `TEMPLATE_OPTIONS` values, `MAX_ENV_ROWS`. Tests updated with an options stub; loading state disables the controls.

### Task 4: Verify, conventions, commit
