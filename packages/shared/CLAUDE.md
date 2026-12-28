# packages/shared — the contract between API and web

Everything both apps must agree on lives here, and **nothing here imports another workspace**.
Never redefine a DTO, enum or limit in an app. Built with `tsup`; run
`pnpm --filter @tmt/shared build` after every edit or the apps keep seeing the old `dist`.

- `src/enums.ts`, `constants.ts`, `labels.ts` — enums, shared limits (`MAX_ENV_ROWS`,
  `MAX_DEVICE_TABLE_COLUMNS = 20`, `MAX_DEVICE_TABLE_ROWS = 300`, `MAX_LIBRARY_NOTE = 500`, `MAX_CASE_SET_CASES = 5000`, `RUN_CASE_STATUSES`,
  `TEST_PLAN_RESULTS`, `TOPIC_SUMMARY_RESULTS` …), display labels.
- `src/schemas/*` — Zod request schemas (used by the API pipes and the web forms).
- `src/dto.ts` — response DTO types (e.g. `OptionsDTO`, `TestPlanItemDTO`, `ProjectDTO`,
  `MeDTO`). Anything the web renders as a list/limit that the backend owns belongs in a DTO.
- `src/logic/*` — pure domain logic with full tests in `test/`:
  `device-library.ts` (tree of typed items, suggestions `suggestValues`/`suggestItems`, `resolvePick` (pick with choices followed to any depth), `retired` items (`isInactive`, `activeChildrenOf`: hidden from suggestions, picks, OS values and device links, still valid for runs), rename,
  respell, link candidates), `device-table.ts` (the `DeviceTable` type: columns with label and typeId, rows of
  strings; `deviceTableFromRuns`, `deviceTableFromText`, `deviceTableText`, `isEmptyTable`,
  `mergeSpans` merges a cell downward only while its value repeats and the cell to its left is
  merged too), `device-table-views.ts` (settings + defaults A5/B6/C5/D8/fRows 8/fCols 4, column
  groups, matrix, tree, cards with unit-side header, header groups, summary, filter,
  `parentHint`, `combineRows`), `options.ts`, `permissions.ts`, `doc-no.ts`, `matrix.ts`,
  `metrics.ts`, `topic-summary.ts` and others.
- Overdue (`logic/overdue.ts`): `isRunOpen` / `isRunOverdue` are the only places that decide whether a test run still
  has a date to meet (cases untested, plan not completed; not overdue on the due date itself). No screen, report or
  sweep compares a run's due date itself.
- Product catalog (`logic/catalog/`, `schemas/catalog.ts`, `CATALOG_LIMITS`, `CATALOG_ERRORS`): `codes.ts`
  (`isCatalogModelCode`, `catalogCodeKey` = what counts as the same code, `catalogClassCode`, `catalogRefNo`),
  `markets.ts`, `rights.ts` (`catalogRights`: exactly lead or manager, never by rank), `status.ts`,
  `list-filter.ts` (list, quick view counts, `catalogModelTotals` = the summary strip), `history.ts` (one row per changed value, grouped by operation).
- SW/EEPROM sets of a class (`schemas/catalog-sets.ts`, `logic/catalog/`): `ids.ts` (one way to write an ID, missing IDs,
  `changedIds`, `matchCatalogIds`), `dates.ts` (calendar dates as text, `latestCalendarDate` = UTC+14), `periods.ts`
  (`recordCatalogPeriod`, `correctCatalogPeriods` return the wanted periods of a class; `catalogPeriodWrites` the writes in
  an order in which periods never overlap; a changed set or start gets a new period id).
- Change to Final (`schemas/catalog-change-points.ts`, `logic/catalog/change-points.ts`): `changePointEffect` (what has to be
  tested again; Test again beats No new test, the only place that decides it), `checkCatalogChangePoints` (what is missing;
  the request schemas use the same rules), `catalogReviewValues` (before and after of the history: no `points` = no review,
  empty = nothing changed).
- App versions and app support (`schemas/catalog-app.ts`, `logic/catalog/`): `app-versions.ts` (the only place that reads a
  version name; what may be done with a version; `appVersionEditNeedsReason` = a changed planned date), `app-support.ts`
  (`appSupportChange` = kind of a change and whether it needs a reason; `appSupportChoice` = Supported, Planned, Not planned or Not set, the only place that
  counts and filters read it), `app-board.ts` (the App support plan: `appBoard` = columns and cards,
  `appBoardViewCounts`), `app-history.ts`.
- Server features (`schemas/catalog-server.ts`, `dto-catalog-server.ts`, `logic/catalog/server-*.ts`). No screen works out a
  value itself: `server-support.ts` (one class in one market, the next app version, live or not, `serverSummary` = the whole
  model, `serverShortText` = a matrix cell), `server-detail.ts` (lines per class, `serverValueAction` = what a save writes,
  `serverEffect` = before and after a save), `server-counts.ts` (AC models: counts and filter), `server-compare.ts` (Compare
  functions), `server-history.ts` (history values, joined lines, quick views and change counts of the History tab),
  `server-features.ts` (name key, order). They return codes and parts, never sentences; the web has the words.
- Requests to change model data (`schemas/catalog-proposals.ts`, `dto-catalog-proposals.ts`, `logic/catalog/proposals.ts`):
  `placesNotRead` / `fillNotRead` (an empty place = not read, never "no ID"), `proposedStart` (test date, else the day it was
  sent), `earlierCatalogPeriod` / `approveCatalogPeriod` in `periods.ts` (a set read before the current one started becomes a closed earlier period; approvals only), `proposalReadOn`, `proposalStep` / `proposalEffect` (what an approval writes: `nothing`, `record`, `correct` or why it is refused; the
  API and the page both ask it, so the page says beforehand what will happen). Both take the record as `{ periods, linkedSets }`: a set that only runs of
  the class still have counts as used. Right `catalogRights().propose`.
- The unit of a run (`schemas/run-unit.ts`, `dto-run-unit.ts`, `logic/catalog/run-unit.ts`, `run-unit-environment.ts`):
  `runUnitPlan` (reading → `link`, `join`, `request`, `ask` or `set_differs`; the editor and the API both ask it),
  `runUnitState` (the first state that fits), `runLabelIsOpen` (Develop or Final is asked again), `runUnitCheckReason` (the
  question before a plan is completed), `runUnitRecord(cls)` (what a reading is compared with, from a `CatalogClassDTO`),
  `runUnitEnvironment` (which rows a save fills, replaces or empties) and `runUnitEnvDifferences`.
- Earlier tests (`dto-catalog-tests.ts`, `schemas/catalog-tests.ts`, `logic/catalog/earlier-tests.ts`): `isEarlierTest`
  (a linked set and a case OK, OK with condition or NG), `earlierTestState` (the first state that fits), `compareTests`
  (newest first; without a test date the day the unit was recorded). `list-filter.ts`: quick view `waiting`,
  `isCatalogModelListed`.
- Unit functions and declared spec (`schemas/catalog-functions.ts`, `logic/catalog/`): `functions.ts` (name key, order,
  place of a new one, up/down, search), `specs.ts` (missing cell = `unknown`, what a save writes, matrix filter),
  `merge.ts` (spec values when a duplicate is merged).
- Excel import of the catalog (`schemas/catalog-import.ts`, `dto-catalog-import.ts`, `logic/catalog/import/`):
  `workbook.ts` (what the reader returns), `types.ts` (state of the catalog, writes), `compare.ts`
  (`compareCatalogImport(file, state, decisions)`, the only comparison; preview and confirm both call it), one file per
  part: `columns.ts`, `models.ts`, `fields.ts`, `cells.ts`, `id-options.ts` (choices) and `id-answers.ts` (answers,
  labels), `statuses.ts`; `summary.ts` (what was imported, fingerprint). First rule everywhere: what the last file said
  already changes nothing and asks nothing, so `test/catalog-import-random.test.ts` must stay green after any change.
  That includes the model code: a model with a new code in TMT is found by `workbookFields.code`.
- Record ids: use `idSchema` / `idCsv` (up to `MAX_ID`, the 32-bit limit of the database), never a bare positive number.
- Schemas worth knowing: `deviceTableSchema`, `deviceTableSettingsSchema`, `preferencesSchema`,
  `printSetupSchema` (+ `DEFAULT_PRINT_SETUP`, `resolvePrintSetup`).

Roles: `PROJECT_ROLES` = viewer, manager, developer, tester, lead. `ROLE_RANK` is a rank, but developer ties with manager, so non-linear abilities live in `ROLE_SETS` (`writeDefects`, `commentDefects`, `manageReleases` = manager + lead, `manageBuilds` = tester + manager + lead); never decide with `roleAtLeast` what the matrix has a key for. `requiredRole()` gives one role (`x-min-role`), `requiredRoleText()` all of a set for messages ("manager or lead"). `can()` and both handle `PERMISSIONS` and `ROLE_SETS`. Fixing teams: `schemas/defect-teams.ts`, `DefectTeamDTO`, `MAX_DEFECT_TEAMS`.

Rules: no hard-coded environment values, no company/product/person names in fixtures, tests next
to every new helper (`pnpm --filter @tmt/shared test`, 186 tests). Colours (R5): `logic/colors.ts` (contrast, readable
text, shade), `DeviceTableSettings.colors` (project colours, defaults when missing), library
types have `group` and `headerColor`, items `color`; `COLOR_PRESETS` and `MIN_CONTRAST` are served
in `OptionsDTO.colors`.
