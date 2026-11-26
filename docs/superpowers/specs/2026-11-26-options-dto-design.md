# Data lists from the backend (OptionsDTO) — short design

Status: approved by the owner (2026-11-26, option ก).

**Why.** Owner's rule: the frontend must not fix data lists itself; the backend sends them in a DTO.

**Approaches.** ก (chosen): move only lists that are data the backend owns, plus configurable limits,
into one `OptionsDTO`. ข: also stop the web using `packages/shared` enums — rejected for now (shared is
already one source for both sides; big change). ค: also labels and colours — rejected (presentation,
Thai wording lives in the web).

**Design.**

- `GET /api/v1/options` (signed-in users, technicians too) → `OptionsDTO`:
  `testPlanResults: string[]` (PASS, PASS WITH CONDITION, NOT PASS, IN PROGRESS, NOT STARTED, -),
  `reportPeriods: { days: number[]; defaultDays: number }` (env `REPORT_PERIOD_DAYS`, default `7,14,30,90`,
  and `REPORT_DEFAULT_DAYS`, default 30, must be one of them),
  `caseStatusChoices`, `fieldTypes`, `caseTemplates` (values only; the web keeps their labels),
  `limits: { maxEnvRows; maxAttachmentBytes; maxUploadBytes }` (env / shared schema limits).
- The backend builds it from its own sources (shared enums, schema limits, `AppConfig`); the zod schemas use
  the same `MAX_ENV_ROWS`.
- Web: `services/options.ts` (`useOptions()`, cached for the session); the test plan row dialog, reports period
  selector, new-run case statuses, suite field types, case templates and the environment editor read from it.
  While loading: controls that need it are disabled (no fallback list in the web).
- Rule added to `docs/conventions.md`: data lists come from the backend; text and colours for showing them stay
  in the web.

**Left to the builder.** File layout, test names.
