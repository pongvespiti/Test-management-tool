# apps/api — NestJS REST API

Follow the root `CLAUDE.md` and `docs/conventions.md` (API section). Key points:

- Layout: `src/common` (decorators, guards, errors), `src/config` (env schema + typed `AppConfig`;
  never read `process.env` elsewhere), `src/prisma` (`this.prisma.db`), `src/modules/<feature>/`
  with `*.module.ts`, `*.controller.ts` (HTTP only), `*.service.ts` (use cases),
  `*.queries.ts` (shared reads), `*.mapper.ts` (row → DTO, pure).
- Every project route has `@ProjectPermission('<key>')` (keys/min roles in `PERMISSIONS` of
  `@tmt/shared`); `@AdminOnly()`, `@SessionOnly()`, `@TechnicianAllowed()` where needed; list error
  codes with `@ApiErrorCodes(...)`. Every route needs an entry in
  `src/modules/openapi/route-docs.ts` (a test fails otherwise).
- Validate with the shared Zod schemas (`@Body({ schema })`, `@Query`, `@Param('x', ID)`); errors
  are `AppException` helpers with stable `UPPER_SNAKE` codes.
- Prisma only; multi-step changes in `$transaction`; write an activity entry
  (`ActivityService.log(tx, …)`) in the same transaction; filter by the project from
  `@CurrentProject()`.
- DTOs, enums, limits and result lists come from `@tmt/shared`. Lists the web needs are served by
  `GET /api/v1/options` (`modules/options`), driven by env (`REPORT_PERIOD_DAYS`,
  `REPORT_DEFAULT_DAYS`, `TOKEN_EXPIRY_DAYS`, `TOKEN_DEFAULT_EXPIRY_DAYS`, `NOTIFICATION_POLL_SECONDS`, `REMINDER_SWEEP_MINUTES`, `DEVICE_HELD_REMINDER_DAYS`, `TIMER_IDLE_MINUTES` (→ `timer.idleMinutes`; `timer.entryKinds` from `TIME_ENTRY_KINDS`), `LIST_PAGE_SIZES`, `LIST_DEFAULT_PAGE_SIZE` → `paging.listPageSizes`/`listDefaultPageSize`) and shared constants; `values` (the value lists of every list field, in display order) and `defectViews` (quick views of the defects list, `DEFECT_QUICK_VIEWS`: Open = New/Open/Assigned/Reopened, In progress, To verify = Resolved/Ready for Verification, Closed = Closed/Rejected). `values.deviceKinds`, `values.deviceStatuses` (lab devices) and `values.sessionStatuses` (exploratory sessions) are the lists the Devices and Sessions pages group and filter by. `values.caseSorts` (`CASE_SORTS`: id, title, owner, updated) are the columns `GET …/suites/:id/cases` accepts as `sort` (+ `dir` asc|desc; ties by case number; omitted = library order, `caseOrderSql` in `cases.queries.ts`).
- ESM: relative imports end in `.js`. Prisma JSON columns: cast with
  `as unknown as Prisma.InputJsonValue`, use `Prisma.DbNull` for null.

## Recently added server features (Device under test work)

- `test-plan` module: `test_plan_rows.device_table` (+by/at) per row; saving a table clears the
  typed `device` text; `deviceTable: null` resets to values from runs. DTO adds `deviceTable`,
  `generatedDeviceTable`, `deviceTableEdited`, `deviceRuns` (latest run per environment).
- `PUT …/test-plan/print-setup` (needs `writePlans`, allowed on completed plans; presentation only)
  stores `test_plans.print_setup`.
- Project `deviceTableSettings` (projects.device_table_settings, lead edits through PATCH project);
  per-user view in `users.device_table_view` via `PUT /auth/me/preferences`.
  The same body also saves `runListPercent` (`users.run_list_percent`, migration `20261217000001_user_run_list_percent`; the Test run page's list width, whole percent inside `RUN_LIST_PERCENT` min..max, checked by `preferencesSchema`, the range `limits.runListPercent` publishes). `savePreferences` updates only the fields sent; null clears one.
- Reminders (`notifications/reminders.*`): `ReminderScheduler` (timer, off when `REMINDER_SWEEP_MINUTES=0`, always off in tests) calls `RemindersService.sweepAll`; pure date rules in `reminder-rules.ts`; kinds `due_soon`/`overdue` (runs, releases), `booking_soon`, `device_held`; dedupe key per event.
- Project run list: `GET /projects/:id/runs` (`execution/runs.controller.ts` → `RunsService.listForProject`, filter rules in `execution/run-list.ts`; query `listProjectRunsQuerySchema`: `q`, `planId`, `topic`, `suiteId`, `planStatus` csv, `testerId`, `buildId`, `from`/`to` matching tested date or due date; newest change first; `Paged<RunDTO>`). Runs are still created and exported per plan.
- `GET /projects/:id/runs/groups` (same filters, no paging; `listRunGroupsQuerySchema`) → `RunsService.groups` + pure `execution/run-groups.ts` (`groupRuns`): every matching run counted into Topic (suite topic, or the suite name when it has none; case-insensitive) → Sub topic (suite) with the result counts summed; `RunGroupsDTO`. Declared before `runs/:runId`.
- List filters take several ids (`idCsv`: `planId=3,8`, `suiteId`, `testerId`, `buildId` at runs; `releaseId`, `buildId`, `assigneeId` and new `priority` csv at defects). Filter-menu value counts: `GET /projects/:id/runs/facets` (`RunFacetsDTO`) and `GET /projects/:id/defects/facets` (`DefectFacetsDTO`), each menu counting with its own filter left out; pure rules `execution/run-facets.ts`, `defects/defect-facets.ts`, helpers `common/lists/facets.ts`. Both routes are declared before the `:id` routes.
- Topics (`topics/topics.service.ts`): `POST …/topics/assign-run` (`assignRunSchema`, `assignTopics`: manager/lead give ONE run to a person or take it back, optional due date; 409 `PLAN_LOCKED` for a completed plan) is what the Team page uses (owner's 6C, 2026-12-08); the old whole-suite `POST …/topics/assign` was removed (the demo seed hands runs out through `assign-run`). `GET /projects/:id/topics` accepts `topic` and `suiteId` (filter) and returns `filterOptions` (all topics with sub-topics before filtering).
- Case sets (`library/case-sets.*`): reusable named groups of cases of one suite (`/projects/:id/case-sets`, add/remove cases, max `MAX_CASE_SET_CASES`); `caseSetId` in the run case filter (`execution/snapshot.ts`, `BAD_CASE_SET` 422).
- Release summary (`reports/release-summary.*`, migration `20261215000001_release_gate`): `GET …/reports/release-summary?releaseId&builds&exclude` (`ReleaseSummaryDTO`; pure maths in `release-summary.ts`) and `release-summary.xlsx` (tables only, `release-summary-xlsx.ts`, permission `export`). Quality gate = project JSON `releaseGate` (PATCH project, lead; `resolveReleaseGate` fills defaults). Defaults leave `rejected` out (`exclude=` empty counts all). Pass rate/executed from current release run cases (`passRateOf`/`progressOf`); per-build pass rate = latest result per library case in that build's runs; still open/closure cumulative in build order (built date, undated last); closed = status `closed`, counted in its fix build (else found build).
- Stand requests of kind `other` (technician work without a stand: `title`, `standId` null); completing one changes no stand.
- Device library (tree of typed items) with revision check (409 on stale save); `GET …/device-library/rename-preview` counts runs a rename would change and runs it skips; rename, map and normalize-runs never touch runs of completed plans.
- Stand QR pages: `GET /stands/code/:code`, stand problems (`stand_issues`: `POST /stands/:id/issues`
  by anyone, `GET /stands/issues`, `POST /stands/issues/:id/resolve` technicians/admins; technicians
  get a `stand_issue` notification; `StandDTO.openIssues`), `GET …/devices/:deviceId`,
  `OptionsDTO.publicUrl` (from `PUBLIC_URL`).

## Tests

- Unit: `pnpm --filter @tmt/api test` (Prisma mocked via `test/unit`). Needs
  `NODE_OPTIONS=--experimental-vm-modules` if you call jest directly.
- E2E: `pnpm --filter @tmt/api test:e2e` against `TEST_DATABASE_URL` (the DB is dropped and
  re-created). Helpers: `createTestApp()`, `createUser()`, `login()` in `test/helpers.ts`.
- New migrations must also be applied to the test database used by e2e (the helpers do it from the
  migration folder).
- Cases (R4): `test_cases.owner_id` (default = creator, bulk `setOwner`), `CaseType.Boundary`, list filters are SQL (`caseFilterSql`) and `GET …/cases/facets` counts each menu with its own filter left out. Excel import/export write "Boundary" in the case-type cell.
- Suite default case template (A22, migration `20261216000000_suite_default_template`): `suites.default_template` (`SuiteDTO.defaultTemplate`, create/update suite). `insertCase` uses it when the create-case body has no `template` (`createCaseSchema.template` is optional); a template the client sends is kept. Excel import and JUnit "create missing cases" stay `text`.
- Suite GUI test switch (C17, migration `20261217000000_suite_gui_test`): `suites.is_gui_test` (default false; `SuiteDTO.isGuiTest`, create/update suite, `RunDTO.suite.isGuiTest` read live in `loadRunDTOs`). A GUI-test suite keeps the older case panel on the Test run page; nothing else in the API depends on it.
- Defects (R4b): statuses new/open/assigned/in_progress/resolved/ready_for_verification/closed/reopened/rejected; transitions are `DEFECT_TRANSITIONS` in `@tmt/shared` (API answers 422 `INVALID_TRANSITION`). `defects/defect-rules.ts`: `statusAfterAssignee` (a defect created with an assignee starts Assigned; setting/clearing the assignee moves New/Open ↔ Assigned). Moving to Ready for Verification needs a build with the fix (`fixedInBuildId` in the transition body, else 422 `FIXED_IN_BUILD_REQUIRED`); the retest queue and `retest` notification start there. Two migrations: the enum values first, the data backfill (old Resolved with a fix build → Ready for Verification) in a separate file.
- Developer role and fixing teams (R4c): `project_role` has `developer` (rank 2, same as manager; `ROLE_SETS.writeDefects` and `commentDefects` = developer/tester/lead, so managers still cannot touch defects). `modules/defect-teams` (`/projects/:id/defect-teams`, lead only to change; list for everybody with `openDefects`); `defects.fixing_team_id`. `defects/defect-rules.ts` `assigneeForTeam`: a defect created or edited with a team and no assignee gets the team lead, an explicit assignee wins; the team lead can hand it to a colleague without leaving the team. Teams have members (`defect_team_members`, migration `20261213000000_defect_team_members`; `memberIds` on create/update, at most `MAX_DEFECT_TEAM_MEMBERS`, the lead is always added; 422 `BAD_TEAM_MEMBER` for someone who cannot work on defects; `DefectTeamDTO.members`, the lead first). Defect list/facets filter by `fixingTeamId` (csv of ids and `none` = `NO_FIXING_TEAM`; `DefectFacetsDTO.team`). Deleting a team keeps its defects (team cleared). 422 `BAD_TEAM` (other project) and `BAD_TEAM_LEAD` (lead cannot work on defects), 409 `DEFECT_TEAM_NAME_TAKEN`. `MAX_DEFECT_TEAMS` in `OptionsDTO.limits.maxDefectTeams`. Two migrations: the enum value first, the table in a separate file. The demo seed adds `demo.dev1`/`demo.dev2` and teams App/Firmware.
- My work (R5a): `GET /projects/:id/my-work?range=day|week|month` (`MY_WORK_RANGES`; Week = Monday–Sunday, Month = the calendar month of `date`; pure `my-work.compute.ts` `periodOf`); each waiting item also carries `dueDate` (run due, YYYY-MM-DD) and `from` (run creator). No new migration.
- Time tracking (R5b, migration `20261212000000_time_tracking`): `RunCase.waitingSec` / `RunCaseResult.waitingSec` (time away that the tester chose to count, kept apart from hands-on `elapsedSec`); `RunTimeEntry` (table `run_time_entries`: kind `setup`/`other`, seconds, note, `workedOn`, author) served by `execution/time-entries.*`: `GET|POST projects/:projectId/runs/:runId/time-entries`, `DELETE …/:entryId` (author or lead; `NOT_ENTRY_AUTHOR`, `TIME_ENTRY_NOT_FOUND`, `PLAN_LOCKED`; GET needs `read`, POST/DELETE `execute`; date defaults to today in the report time zone; activity `time_logged` / `time_removed`). `RunDTO` / `RunSummaryDTO` / `PlanDTO` carry `time {elapsedSec, waitingSec, loggedSec}` (a plan sums its runs); `MyWorkDTO.summary` has `waitingSec` and `loggedSec`. Tests: shared 188, API unit 715, e2e 431.
- Server team: `users.is_server_team` (`isServerTeam` in `UserDTO`, migration `20261222010000_server_team`), set by admins only, never with `isTechnician` (422 `SERVER_TEAM_TECHNICIAN`); gives no right yet.
- Product catalog (`modules/catalog`, migration `20261222000000_catalog_models`; `/catalog/models|classes|sizes|history`, belongs to no project): every route has `@CatalogPermission('read' | 'edit')` (`catalogRights()` in `@tmt/shared`: admins and exact lead/manager of any project edit, technicians nothing). Every write runs in one transaction with its history: `CatalogHistoryService.recordChange(tx, …)` writes the `catalog_changes` rows and one activity line; call it before a delete. Locks always in the order codes (`lockCodes`, advisory), model, sizes (`catalog.queries.ts`); the row of a model also protects its classes. PATCH compares `updatedAt` under that lock (409 `CATALOG_CHANGED`). Code rules and collisions: `catalog-codes.ts` (409 `CATALOG_CODE_TAKEN`, 422 `CATALOG_SIZE_RETIRED` / `BAD_CATALOG_SIZE`); a rename first moves the keys of its own classes aside. What is in use: only `catalog-usage.ts` (409 `CATALOG_IN_USE`). After a model is deleted `?modelId=` finds nothing; `entityType` + `entityId` still does.
- Pending here: nothing specific; Excel changes touch `packages/excel` and the export routes in
  `modules/reports` / `modules/test-plan`.
