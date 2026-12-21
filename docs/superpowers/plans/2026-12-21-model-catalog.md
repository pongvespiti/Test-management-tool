# Plan: system-wide product catalog

Status: approved direction 2026-12-21, mockups v4 waiting for approval, no code yet

Decision record: [ADR-011](../../adr/011-system-wide-product-catalog.md). This plan replaces the
first version of the same file, which kept SW/EEPROM IDs and functions on the model code.

## 1. Goal

One list of AC models, shared by every project, that answers what the team looks up by hand today:

| Question                                                        | Where it is answered                                   |
| --------------------------------------------------------------- | ------------------------------------------------------ |
| Is this model new, on sale or discontinued?                     | Model list, model page                                 |
| Which sizes does it have, and which SW/EEPROM is in each one?   | Model page, Classes tab                                |
| Which SW/EEPROM did it have before, and who changed the record? | Model page, Classes and History tabs                   |
| Which functions should it have, and which are proven by a test? | Model page, Functions tab; Function support page       |
| Does the app support this model, or in which version will it?   | Model page, App support tab; App support plan          |
| Is Energy monitoring (or Air card ...) on for it on the server? | Model page, Server features tab; Function support page |
| Which units must I test, and which are the same firmware?       | Compare SW/EEPROM                                      |
| Exactly which firmware was tested in this run?                  | Run page                                               |

## 2. Words

| Word          | Meaning                                                                                              | Example                               |
| ------------- | ---------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Model         | The code with `**`, one row pair in the workbook                                                     | ACU\*\*X                              |
| Class (คลาส)  | One size inside a model                                                                              | ACU25X, ACU35X, ACU50X                |
| Configuration | One set of four IDs: SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor, labelled Develop or Final | SW-4120 / SW-5120 / EE-2214 / EE-3310 |
| Function      | A unit function: a mode, special mode, swing ...                                                     | Cool, Dry                             |
| Control path  | How the function is used: App or Remote. Always kept apart                                           |                                       |
| Declared spec | What the workbook says about a function                                                              | Read/Write                            |
| Tested result | What a run showed about a function on one configuration                                              | Supported in RUN-12                   |
| App version   | A version of the app in one system-level list. Not a project Release                                 | 1.1.8                                 |

Three sources are never mixed: **unit** functions, **app** support of the model and **server**
features. Each has its own tables, words and page area.

## 3. Data model

New tables in `packages/database/prisma/schema.prisma`. Usual audit columns (`created_by_id`,
`updated_by_id`, both `SetNull`, and timestamps) are left out below. Enum values are mirrored in
`packages/shared/src/enums.ts`.

### 3.1 Models, classes, configurations

| Table                          | Key columns                                                                                                                                                                                                                                                                                                                                                                                                                       | Unique and indexes                                                                                                                                                                     |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catalog_models`               | `code`, `code_key` (normalised), `ref_no` (FAM-01 ..., given once by the system when the model is created, never reused), `markets` (text array; a model can be sold in several), `market_status` (new, current, discontinued), `gen`, `fitment` (built_in, option, unknown), `remote_code`, `manual_url`, `remark`, `workbook_sw_id` and `workbook_eeprom_id` (what the last file said), `retired_at`, `missing_since_import_id` | unique `code_key`; unique `ref_no`; index `market_status`                                                                                                                              |
| `catalog_sizes`                | `size`, `sort_order`. The list of allowed classes; editors add to it                                                                                                                                                                                                                                                                                                                                                              | unique `size`                                                                                                                                                                          |
| `catalog_classes`              | `model_id`, `size_id`, `code` and `code_key` (made from the model code), `market_status` (null = same as the model), `is_reference`, `retired_at`                                                                                                                                                                                                                                                                                 | unique (`model_id`, `size_id`); unique `code_key`; partial unique `model_id` where `is_reference`                                                                                      |
| `catalog_configurations`       | `sw_indoor`, `sw_outdoor`, `eeprom_indoor`, `eeprom_outdoor` (all `''` = not recorded), `label` (develop, final), `corrected_to_id`, `retired_at`                                                                                                                                                                                                                                                                                 | unique on the four IDs; check: at least one ID is filled                                                                                                                               |
| `catalog_class_configurations` | `class_id`, `configuration_id`, `valid_from` (null = start not known), `valid_to` (null = current; the day the next one starts), `source` (workbook, manual, run), `import_id`, `proposal_id`                                                                                                                                                                                                                                     | partial unique `class_id` where `valid_to` is null; exclusion constraint on `class_id` + `daterange(valid_from, valid_to)`; index `configuration_id`; check: `valid_from` < `valid_to` |

- IDs are trimmed and put in upper case by one shared function before they are stored or compared.
- "Not recorded" is an empty text, not null, so the plain unique constraint covers all four columns.
  The schema already uses `@default("")` this way.
- One class uses one configuration at a time. Develop firmware is simply the current configuration
  until Final firmware replaces it (open point 3).
- **Periods.** `valid_to` is the first day that no longer counts. A start that is not known counts as
  "always before". Periods may not overlap: the exclusion constraint (raw SQL, extension `btree_gist`)
  refuses it in the database. Import, approval, correction and new firmware all go through one
  function, `setClassConfiguration(tx, ...)`, which locks the class row first.
- **Two changes on one day.** If the current period also started that day, its configuration is
  replaced instead of closing a period with no days in it. The history keeps both changes.
- The reference class is the size the workbook IDs belong to. Admins, leads and managers can move it
  to another class; IDs already recorded stay where they are. The stored workbook IDs are cleared, so
  the next import compares the file with the new reference class.
- The four IDs are never changed by `PATCH`. Only the label can be edited directly; IDs change
  through the correction in 3.6.

### 3.2 Unit functions

| Table                      | Key columns                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Unique and indexes                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `catalog_functions`        | `group_name`, `group_order`, `name`, `header_key` (group name + function name, to match the workbook column; the same name may appear in two groups), `sort_order`, `retired_at`                                                                                                                                                                                                                                                                                    | unique `header_key`                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `catalog_specs`            | `model_id`, `control_path` (app, remote), `function_id`, `value` (read_write, read_only, not_supported, unknown), `workbook_value` (what the last file said; null = never in a file), `source` (workbook, manual), `import_id`                                                                                                                                                                                                                                      | unique (`model_id`, `control_path`, `function_id`)                                                                                                                                                                                                                                                                                                                                                                                         |
| `catalog_function_results` | `configuration_id` (null while the proposal waits), `model_id`, `class_id` (null only for planned), `control_path`, `function_id`, `result` (supported, not_supported, planned), `label_at_test`, `tested_on`, `app_version_id` and `app_version_text` (results through the app), **evidence** (see below), `note`, `review_decision` (unit_bug, spec_wrong), `reviewed_by_id`, `reviewed_at`, `review_note`, `defect_id` (`SetNull`), `defect_key`, `withdrawn_at` | partial unique (`run_id`, `control_path`, `function_id`) where `run_id` is not null and `withdrawn_at` is null; partial unique (`configuration_id`, `model_id`, `control_path`, `function_id`) where `result` is planned and `withdrawn_at` is null; check: planned has an empty `run_code` and no class, a tested result has both; index (`configuration_id`, `model_id`, `control_path`, `function_id`); index (`function_id`, `result`) |

- "Not verified", "Confirmed" and "Differs from spec" are worked out when read, never stored. They
  follow the rules in section 4, written once in `packages/shared`.
- **Evidence.** A run code is unique only inside one test plan, so RUN-11 can exist many times. Every
  row that names a run (results, server checks, proposals) therefore keeps `run_id` (`SetNull`) and
  text copies of `run_code`, `run_plan_doc_no` and `run_project_key`. The server copies them from the
  run; the request cannot set them. The copies stay when the run is deleted, and an empty `run_id`
  with a `run_code` reads "run deleted". Section 5 says who sees which part.
- Results have no files of their own. Pictures and videos stay on the run and on the defect.
- If a tester changes a result that was already reviewed, the review columns are cleared and the item
  returns to Approvals when it still differs. The old decision stays in the history.

### 3.3 App support

| Table                  | Key columns                                                                                                                                                     | Unique and indexes                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `app_versions`         | `name`, `sort_key` (made by the shared version compare function), `target_on` (planned release date), `released_on` (null = not released), `note`, `retired_at` | unique `sort_key`                                                                                                             |
| `catalog_app_supports` | `model_id`, `status` (supported, planned, not_planned), `since_version_id`, `planned_version_id`, `note`                                                        | unique `model_id`; index `planned_version_id`; checks: supported needs `since_version_id`, planned needs `planned_version_id` |

A new `target_on` is written to the history like any other change, because it moves the date of every
model planned for that version.

### 3.4 Server features

| Table                        | Key columns                                                                                                                                | Unique and indexes                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| `catalog_server_features`    | `name`, `name_key`, `sort_order`, `retired_at`. Starts with Energy monitoring, Air card, GPS Interlock, Service linkage                    | unique `name_key`                                                                                                                  |
| `catalog_server_enablements` | `class_id`, `feature_id`, `market` (`''` = all markets), `enabled`, `from_version_id` (null = every version), `note`                       | unique (`class_id`, `feature_id`, `market`); index `feature_id`                                                                    |
| `catalog_server_checks`      | `class_id`, `configuration_id`, `feature_id`, `market`, `app_version_id`, `works`, `tested_on`, evidence as in 3.2, `note`, `withdrawn_at` | partial unique (`run_id`, `feature_id`, `market`, `app_version_id`) where `withdrawn_at` is null; index (`class_id`, `feature_id`) |

- "Whole model" in the screen writes one row per class.
- No row means **Not recorded**, never Off. Off is a value that somebody chose.
- For a server check the tester picks the app version from the list. The free text in the run
  environment ("1.1.8 test build") is only used to preselect it.
- If the server later registers features per firmware, a nullable `configuration_id` is added and the
  unique constraint becomes `UNIQUE NULLS NOT DISTINCT` on the four columns (PostgreSQL 15+, raw SQL).
  A normal unique constraint is not enough: it accepts duplicate rows when the column is null.

### 3.5 Proposals, history, imports and project links

| Table                | Key columns                                                                                                                                                                                                                                                                                                                                                         | Unique and indexes                                                                                                                                                     |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catalog_proposals`  | `kind` (new_configuration, id_correction), `class_id`, `configuration_id` (the wrong one, for a correction), the four proposed IDs, `label`, `valid_from`, `reason`, evidence as in 3.2, `status` (waiting, approved, rejected, withdrawn), `decided_by_id`, `decided_at`, `decision_note`                                                                          | partial unique (`class_id`, `kind`, `configuration_id`, the four IDs) `NULLS NOT DISTINCT` where `status` is waiting; index (`status`, `created_at`); index `class_id` |
| `catalog_changes`    | `operation_id` (the same for all rows of one action), `model_id` (null for shared lists; `SetNull`), `model_code` (copied), `class_id` (null = not about one class; `SetNull`), `entity_type`, `entity_id`, `action`, `before` and `after` (JSON), `reason`, `source` (manual, workbook, proposal), `import_id`, `proposal_id`, `user_id`, `at`. Only ever added to | index (`model_id`, `at`); index `operation_id`; index (`entity_type`, `entity_id`, `at`)                                                                               |
| `catalog_imports`    | `file_name`, `sha256`, `sheet`, `stats`, `decisions` and `diff` (JSON), who, when. The file itself is not kept                                                                                                                                                                                                                                                      | index `created_at`                                                                                                                                                     |
| `run_configurations` | `run_id` (primary key, `Cascade`), `class_id` and `configuration_id` (`Restrict`; configuration is null while the proposal waits), `proposal_id`; **snapshot**: `model_code`, `class_code`, the four IDs as read, `label`; `linked_by_id`, `linked_at`                                                                                                              | index `configuration_id`; index `class_id`                                                                                                                             |
| `test_plan_units`    | `plan_id` (`Cascade`), `class_id` (`Restrict`), `configuration_id` (`Restrict`; null when the class has none yet), `class_code`, `covers` (JSON: class codes this unit stands for), `sort_order`, `added_by_id`                                                                                                                                                     | unique (`plan_id`, `class_id`)                                                                                                                                         |

Also `users.is_server_team` (boolean, default false), next to `is_technician`. That is 18 new tables.

`run_configurations` is its own table, not columns on `test_runs`, so that a catalog correction
never writes to a run of a completed plan. The existing `imports` table cannot be reused because
its `project_id` is required.

**Units of a plan.** Adding or removing one uses `lockEditablePlan`, so a completed plan answers 409
`PLAN_LOCKED`. The list is not part of the controlled form, so signatures are not marked as changed.
After a correction the unit keeps its place in the list, points to the corrected configuration and
shows "IDs corrected" with the date.

### 3.6 History, retire and corrections

- **History.** One helper, `recordChange(tx, ...)`, writes who, when, before and after to
  `catalog_changes` in the same transaction as the change, plus the usual one-line `ActivityLog`
  entry with `projectId: null`. Every History tab reads `catalog_changes`. A reason is required for
  an ID correction, a rejection and a moved app version.
  - One row per changed value: an import that changes five spec cells writes five rows, and a change
    for a whole model writes one row per class. The screen joins rows of one `operation_id` that have
    the same before and after ("all classes").
  - A change to a configuration that classes of several models use writes one row per model. App
    versions, sizes, functions and server features belong to no model: `model_id` is null.
  - A proposal writes a row when it is made; the screen reads "waiting" from the proposal itself.
- **Delete or retire.** A model, class, size, configuration, function, app version or server feature
  that anything uses cannot be deleted (409 with a stable code), only retired. Retired records leave
  the pick lists but stay in runs, reports and history. An unused one may be deleted by an editor; its
  history rows stay, with the copied model code. Retired is housekeeping; Discontinued is a market
  fact. They are separate.
- **New firmware** closes the current period and opens a new one. The old configuration stays.
- **Wrong ID record.** One operation, used both by an approved proposal and by a lead or manager
  directly:
  1. The class in the proposal, its period, runs and results are selected from the start. Only when
     other classes use the same wrong record does the dialog open a list, where the person ticks which
     of those were also a wrong reading. Classes that really have those IDs stay.
  2. The server finds the configuration with the right four IDs or creates it.
  3. The selected class periods, run links and results move to the right configuration. Results keep
     their `label_at_test`. The run **snapshot is not touched**, so the run still shows what the tester
     read.
  4. If nothing uses the wrong configuration any more, `corrected_to_id` is set and it leaves the
     pick lists. It is never deleted.
  5. `catalog_changes` gets the before, after and reason. The run page shows "Read as EE-2261,
     corrected to EE-2216 by Demo Lead" with the date.
- **Filling in a missing ID** later is the same operation. A class that shares the incomplete record
  is not changed unless it is ticked.

## 4. Rules for what a screen shows

Written as pure functions in `packages/shared/src/logic/catalog/` and used by both API and web.

### 4.1 Function: declared spec against tested result

| Workbook mark | Declared spec      | Newest result: Supported | Newest result: Not supported | No result                          |
| ------------- | ------------------ | ------------------------ | ---------------------------- | ---------------------------------- |
| O             | Read/Write         | Confirmed                | **Differs from spec**        | Not verified, spec shown beside it |
| triangle      | Read only          | Confirmed                | **Differs from spec**        | Not verified, spec shown beside it |
| X             | Not supported      | **Differs from spec**    | Confirmed                    | Not verified, spec shown beside it |
| blank         | Spec not known yet | Supported, no spec yet   | Not supported, no spec yet   | Not verified, spec not known yet   |

- The result counts for configuration + model + control path + function. The newest by test date
  wins, but a Final result is never replaced by a Develop one. Older ones stay visible. A withdrawn
  result does not count.
- Planned is set by a lead or manager without a run. It shows only while there is no tested result.
- Tested against an unknown spec is information, not a difference: it is not in the review list and not
  in the "Needs attention" count.
- A result made on Develop is shown with that label and is not counted as final. `label_at_test`
  keeps this true even if the label becomes Final later.
- **Differs from spec** goes to the review list. The lead or manager chooses _Unit bug_ (link or
  create a defect in the project of the run) or _Spec is wrong_ (correct the spec, with history).
  A test never changes the spec by itself. After _Unit bug_ the status stays Differs from spec, drawn
  as settled next to the defect key, and it is no longer counted.
- **Different results in two models with the same configuration** is a warning on both. Both are
  kept. Incomplete configurations are not compared this way.
- Status is always written in words. O, X and triangle appear only as the legend of the import.

**One cell for a whole model** (Function support page, one model + control path + function). It uses the
current configuration of every class that is not retired. The first line that fits is shown:

| Order | Shown                            | When                                                             |
| ----- | -------------------------------- | ---------------------------------------------------------------- |
| 1     | Differs from spec                | Any class differs, also when the decision is already Unit bug    |
| 2     | Confirmed, all classes           | Every class is confirmed on Final firmware                       |
| 3     | Confirmed, some classes (n of m) | At least one class is confirmed on Final firmware                |
| 4     | Planned in unit firmware         | Any class is planned                                             |
| 5     | Tested, spec not known           | Any class has a result, but the spec is blank                    |
| 6     | Not verified                     | Everything else, also a class that was only confirmed on Develop |

When the spec is Not supported, lines 2 and 3 read "Confirmed: not supported" and are not green.

### 4.2 App support and market status

- The two facts are independent; every combination is allowed (for example Current + Planned for
  1.1.8). A class shows the market status of its model unless it has its own.
- No row yet reads "Not set". It is not counted as Not planned, because Not planned is a decision. The
  import never sets app support. The board shows Not set models under the last column.
- When a planned version is released, the model is flagged "Version is out, confirm support". It does
  not become Supported by itself.

### 4.3 Server features

- For a class, market and app version: the row of that market wins over the row for all markets. The
  feature is on when `enabled` is true and the version is `from_version_id` or later. No row at all
  reads Not recorded.
- Roll-up to the model, over its classes that are not retired and its markets. The first line that
  fits is shown:

  | Order | Shown                          | When                                                                 |
  | ----- | ------------------------------ | -------------------------------------------------------------------- |
  | 1     | **Some classes** (n of m)      | On for at least one class, and at least one class is on in no market |
  | 2     | **Some markets** (their names) | On for every class, but not in every market of the model             |
  | 3     | On                             | On for every class in every market                                   |
  | 4     | Off                            | Off was recorded for every class and market                          |
  | 5     | Not recorded                   | Everything else                                                      |

- **Start version.** Without a chosen app version the screens show the start version: one ("from
  1.1.7"), two ("from 1.1.7 or 1.1.8") or more ("from 1.1.6 to 1.1.8"). With a chosen version they show
  what is on in that version. A start version that is not released yet has its own words and look
  ("Will be on in 1.1.8"), never the look of a feature that is live.
- If the newest check in a run disagrees with the server value for the same market and version, show
  "Test differs from server". The server value never changes because of a test. This is only a flag on
  the model and in the matrix: it does not go to Approvals and is not in the count on that menu.

### 4.4 Compare SW/EEPROM

- Uses the current configuration of each chosen class. Two views: same SW + same EEPROM, and same SW
  with different EEPROM. "Same" means indoor and outdoor both match.
- Each group gets one suggested unit: the reference class first; if there are several or none, the
  model that was picked first, then the smallest size. In the second view the units with another EEPROM are named as
  not covered for EEPROM.
- A class with any ID not recorded is never covered by another unit. It goes to "Must be tested".
- If a group holds several models and their declared or tested functions differ, a warning lists the
  functions.

## 5. Who may do what

| Action                                              | Admin | Lead or manager of any project | Server team | Tester of any project | Developer, viewer |
| --------------------------------------------------- | ----- | ------------------------------ | ----------- | --------------------- | ----------------- |
| Read the catalog                                    | yes   | yes                            | yes         | yes                   | yes               |
| Edit models, classes, configurations, spec, import  | yes   | yes                            | no          | no                    | no                |
| Edit app versions and app support                   | yes   | yes                            | no          | no                    | no                |
| Approve proposals, review differences               | yes   | yes                            | no          | no                    | no                |
| Edit server features and where they are on          | yes   | yes                            | yes         | no                    | no                |
| Propose a configuration or an ID correction         | yes   | yes                            | no          | yes                   | no                |
| Record the unit, results and server checks of a run | yes   | lead of that project           | no          | in own project        | no                |
| Use the compare list in a test plan                 | yes   | lead of that project           | no          | no                    | no                |
| Give the server team flag                           | yes   | no                             | no          | no                    | no                |

The Server team column is an account with only that flag. Project roles add their own rights: a server
team member who is also tester or lead of a project may do what that role may do.

How it is built:

- `catalogRights()` in `packages/shared/src/logic/catalog/rights.ts` returns `edit`,
  `editServerFeatures` and `propose` from the user flags and the project roles. The API and `MeDTO`
  (`apps/api/src/modules/auth/auth.service.ts`) both use it. System pages have no project, so the web
  reads these flags instead of `useProject().can()`.
- "Lead or manager" is a check for exactly the roles `lead` and `manager`. Only the query pattern is
  taken from `canRequest` in `apps/api/src/modules/stands/stands.service.ts`; that function checks
  tester and lead. `roleAtLeast()` must not be used: a manager ranks below a tester there.
- A new decorator `@CatalogPermission(...)` with a guard, next to `@ProjectPermission` in
  `apps/api/src/common/decorators/auth.decorators.ts`, so that the role also appears in the REST API
  page. Run and plan routes keep `@ProjectPermission`, with one new key `managePlanUnits` (lead).
- `isServerTeam` is set like `isTechnician`, but it only **adds** a right. It does not lock the person
  out of projects. It cannot be combined with `isTechnician`. Files: `common/types/auth.ts`,
  `common/users/user-refs.ts`, `modules/auth/session.service.ts`, `modules/auth/api-token.service.ts`,
  `modules/users/users.service.ts` (`assertRoles`), `packages/shared/src/schemas/admin.ts` and
  `dto.ts`, `apps/web/src/features/admin/user-forms.tsx` and `users-page.tsx`.
- Technician accounts stay limited to the test stands (`auth.guard.ts` already refuses them).
- **Naming a run.** `run_id` in a proposal, result or server check is accepted only when the caller has
  `execute` in the project of that run; otherwise 404, as if the run did not exist. A linked `defect_id`
  must belong to the project of the run and be readable by the caller.
- **Creating the defect of a review.** `writeDefects` is developer, tester and lead, so a manager cannot
  create defects today. The review route itself creates the defect for an admin or for a lead or manager
  **of the run's project**; `writeDefects` does not change. A lead or manager of another project records
  _Unit bug_ with a note, and a lead or tester of the project links the defect later (open point 15).
- **Runs of other projects.** Members of the run's project and admins get everything. Others get only
  the run code, the test date, the class, the result and an evidence number (the id of the row, so two
  runs called RUN-11 can be told apart). They do not get the project, plan, document number, link,
  tester's name, note, review note, rejection reason or defect key. One shared mapper,
  `catalog-evidence.mapper.ts`, does this for every route that returns evidence: configuration detail,
  results, differences, proposals, server checks, history and compare.

## 6. API

New module `apps/api/src/modules/catalog/`, one controller and service per area. Every route is
described in `modules/openapi/route-docs.ts`. All paths are under `/api/v1`.

| Area           | Routes                                                                                                                                                                                                                                                                                                   | Right                      |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Models         | `GET /catalog/models` (filters: text, market, market status, gen, app support, function + path, server feature, retired; the text also finds SW and EEPROM IDs; each row carries its attention counts: differs from spec, differs from server, waiting, not in the last file), `GET /catalog/models/:id` | read                       |
|                | `POST /catalog/models`, `PATCH` and `DELETE /catalog/models/:id`, `POST .../retire`, `.../restore`                                                                                                                                                                                                       | edit                       |
| Sizes          | `GET /catalog/sizes`                                                                                                                                                                                                                                                                                     | read                       |
|                | `POST`, `DELETE /catalog/sizes`                                                                                                                                                                                                                                                                          | edit                       |
| Classes        | `POST /catalog/models/:id/classes`, `PATCH` and `DELETE /catalog/classes/:id`, `POST .../retire`, `.../restore`                                                                                                                                                                                          | edit                       |
| Configurations | `GET /catalog/configurations`, `GET /catalog/configurations/:id` (classes, runs, results)                                                                                                                                                                                                                | read                       |
|                | `POST /catalog/classes/:id/configurations` (new firmware), `PATCH /catalog/configurations/:id` (label), `POST /catalog/configurations/:id/correct` (`dryRun=true` lists what is affected)                                                                                                                | edit                       |
| Proposals      | `GET /catalog/proposals`                                                                                                                                                                                                                                                                                 | read                       |
|                | `POST /catalog/proposals`; `POST .../:id/withdraw` (own only)                                                                                                                                                                                                                                            | propose                    |
|                | `POST /catalog/proposals/:id/approve` (may change the four IDs, the label and the start date), `.../reject`                                                                                                                                                                                              | edit                       |
| Functions      | `GET /catalog/functions`, `GET /catalog/function-matrix`                                                                                                                                                                                                                                                 | read                       |
|                | `PATCH /catalog/functions/:id`, `PUT /catalog/models/:id/specs`, `POST /catalog/function-results/planned`                                                                                                                                                                                                | edit                       |
| Differences    | `GET /catalog/differences` (from spec, from server)                                                                                                                                                                                                                                                      | read                       |
|                | `POST /catalog/function-results/:id/review`, `POST /catalog/function-results/:id/withdraw`, `POST /catalog/server-checks/:id/withdraw`                                                                                                                                                                   | edit                       |
| App            | `GET /app-versions`, `GET /catalog/app-support`                                                                                                                                                                                                                                                          | read                       |
|                | `POST`, `PATCH`, `DELETE /app-versions`, `PUT /catalog/models/:id/app-support`                                                                                                                                                                                                                           | edit                       |
| Server         | `GET /catalog/server-features`, `GET /catalog/server-support?market=&appVersionId=`                                                                                                                                                                                                                      | read                       |
|                | `POST`, `PATCH`, `DELETE /catalog/server-features`, `PUT /catalog/server-enablements` (a list of changes, each with class, feature, market, value and start version; all in one transaction)                                                                                                             | editServerFeatures         |
| Compare        | `GET /catalog/compare?classIds=`                                                                                                                                                                                                                                                                         | read                       |
| Import         | `POST /catalog/imports/preview`, `POST /catalog/imports`                                                                                                                                                                                                                                                 | edit                       |
|                | `GET /catalog/imports`, `GET /catalog/imports/:id`                                                                                                                                                                                                                                                       | read                       |
| History        | `GET /catalog/history?modelId=&entityType=`                                                                                                                                                                                                                                                              | read                       |
| Run            | `POST .../plans/:planId/runs` (existing route) takes an optional `unit`; `GET` and `PUT /projects/:projectId/runs/:runId/configuration`, `PUT .../function-results`, `PUT .../server-checks`                                                                                                             | project `read` / `execute` |
| Plan           | `GET`, `POST /projects/:projectId/plans/:planId/units`, `DELETE .../units/:unitId`                                                                                                                                                                                                                       | `read` / `managePlanUnits` |

- Lists are loaded whole and filtered with shared logic; about 50 models and a few hundred classes do
  not need paging.
- A run form with a unit is saved in one transaction: run, snapshot and, when needed, the proposal. If
  one part fails, nothing is saved.
- Two people editing the same record: the client sends `updatedAt`, and an older one gets 409. A
  proposal that no longer matches the current period of its class gets 409 on approval.
- Status lists and limits reach the web through `GET /options` (`OptionsDTO`). Markets, gens, sizes,
  functions, features and versions come from the data.

## 7. Excel import

### 7.1 What the workbook looks like (general structure only)

The real file never enters the repo and is not described cell by cell here. The importer must cope with:

- One sheet, two rows per model (App, then Remote), two header rows (merged group names above the
  function names).
- Identity columns: model code, one SW ID, one EEPROM ID, generation, built in / option, one market per
  model, new or current, remarks, remote-control code. **There is no size column.**
- Marks O, X, triangle and blank, sometimes with a trailing space; the text "Not found" in place of an
  ID; cells that hold a link instead of a mark. Links go to the manual link of the model and are never
  read as a unit function or a server feature.
- **One SW ID and one EEPROM ID, not four.** Until the owner answers open point 1 they are read as the
  indoor IDs of the reference class. The outdoor IDs are typed on the Classes tab.

### 7.2 Behaviour

1. **Preview.** The file is read and compared; nothing is written. Columns are matched by header name,
   not position. The preview lists new models, changed cells, ID changes, missing models, unknown
   headers and warnings.
2. **Decide.** The preview compares three values: the file, the app, and what the **last file** said
   (`workbook_value`, `workbook_sw_id`, `workbook_eeprom_id`). If the file still says the same as the
   last file, the app value stays and nothing is asked. So a choice is made once, not on every import.
   Only when the workbook value itself changed, or was never imported, does this table apply:

   | Situation                                                              | Default in the preview                                                                            |
   | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
   | The class has no IDs yet                                               | Fill in the IDs of the file; the others stay Not recorded                                         |
   | Workbook ID differs from a typed or run ID                             | No default; pick one: keep the app value, _new firmware from date_, or _correction_ of a wrong ID |
   | The ID came from the last file and the new file has another            | No default; pick _new firmware from date_ or _correction_                                         |
   | Model has no reference class yet                                       | Pick or type the size, or leave the IDs out                                                       |
   | The size typed for a model is not in the size list                     | Warning; the class and its IDs are skipped until someone presses Add size                         |
   | Blank cell where a value is known, or "Not found" where an ID is known | Keep the known value; the cell is listed                                                          |
   | Spec was corrected in the app, and the new file has another new value  | Take the file value; the cell is listed with both                                                 |
   | A spec change makes a tested function differ                           | Warning that names the class and the run; it goes to Approvals after the import                   |
   | Market of the file is not in the list of the model                     | Add it; markets typed in TMT stay                                                                 |
   | Model is Discontinued in the app, workbook says new or current         | Keep Discontinued                                                                                 |
   | Unknown function header                                                | Add as new, or "same as" an existing function                                                     |
   | A new code and a missing code                                          | Two models, or "same model, new code"                                                             |

   Only the ID columns that the file has are compared. For _new firmware_ the outdoor IDs start as Not
   recorded: the old ones are shown beside the row but not carried over. For a _correction_ they stay.

3. **Confirm.** The last workbook values are stored for every cell and ID, whatever was chosen. The same file is sent again with the decisions and the fingerprint of the preview
   (file hash + newest `catalog_changes` id). If the catalog changed in between: 409, preview again.
   All writes are one transaction.
4. **After.** A model missing from the file is only flagged ("not in the last file") until it appears
   again. Classes, configurations, app support and server features typed in TMT are never removed. App support
   and server features are never set by an import.

Code: reader in `packages/excel/src/import/catalog.ts`, reusing `workbook.ts`, `cell-text.ts` and
`zip-guard.ts` of that folder; the comparison in `packages/shared/src/logic/catalog/import-diff.ts`;
writing in `apps/api/src/modules/catalog/catalog-import.service.ts`. Tests use a generated workbook
with made-up ACU-xx codes and the quirks above.

## 8. Runs

- The run form and run page get **Unit tested**: choose the class, then the configuration, or type the
  four IDs read from the unit. The list shows the current configuration first.
- If the four IDs match a configuration the class uses or used, the run is linked at once. Otherwise
  the run saves the snapshot and a proposal in one transaction and shows "Waiting for approval". A second
  run with the same class and IDs joins the waiting proposal; the unique index in 3.5 makes sure of it.
- The proposal already carries Develop or Final and a start date (the test date of the run), so approving
  is one click. "Edit first" lets the approver change the label, the date or one of the four IDs. All
  runs and results of the proposal get the configuration and its label; the four IDs as read stay. On
  rejection the run keeps the snapshot, shows the reason and asks for a new reading.
- A completed plan refuses a new reading, so a rejected proposal would leave its results uncounted.
  Therefore completing a plan lists its waiting proposals as a warning, and the approver can correct the
  IDs while approving instead of rejecting.
- Results typed while a proposal waits are kept but counted only after approval.
- A later edit of the run changes the link and its results together, and only while the plan is open.
  A completed plan refuses it with the usual `PLAN_LOCKED`. A catalog correction moves the link but
  never the snapshot, the environment or the signed report.
- Copying a run (`duplicate` in `runs.service.ts`) and making a re-run (`run-changes.service.ts`) copy
  the class only. The earlier IDs are offered for the tester to confirm, because the snapshot must be
  what was read this time. Until then the run shows "Unit not confirmed", even if the copied environment
  already has ID text.
- Reports of controlled forms do not change. `TestRun.environment` stays the source for them and for
  Device under test. When the suite has empty labels for unit model or SW/EEPROM, linking the unit
  fills them; typed text is never overwritten, a difference is shown as a warning. Renaming in the
  device library (`dimensions.service.ts`) does not touch the link or the snapshot.
- The unit is optional: suites that do not test an AC unit have none. Function results and server
  checks cannot be recorded without it.

## 9. Web

Routes sit outside projects, like `/stands` (helpers in `apps/web/src/lib/routes.ts`). The sidebar
gets a "Products" section, inside and outside a project, in
`apps/web/src/components/layout/nav-config.ts`, with five entries as in mockup v4: AC models, Function
support, App support plan, Compare SW/EEPROM, Approvals. The count on Approvals (waiting proposals +
open spec differences) is shown only to people who can decide.

| Route                                 | Content                                                                                                          | Mockup v4      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------- | -------------- |
| `/catalog`                            | Model list with filters in the URL, what needs attention, button Import                                          | 1              |
| `/catalog/[modelId]?tab=`             | Tabs: Functions (opens first), Classes and SW/EEPROM, App support (with market status), Server features, History | 2, 3, 5, 6, 12 |
| `/catalog/functions`                  | Matrix of models by function, per control path, spec or test results, with the server features beside it         | 7              |
| `/catalog/app-support`                | Models by app version, move a model with a reason; App versions opens the version list                           | 4              |
| `/catalog/compare`                    | Groups, suggested units, Use in test plan                                                                        | 8              |
| `/catalog/approvals`                  | Waiting proposals and open differences from spec                                                                 | 9              |
| `/catalog/import`, `/catalog/imports` | Preview and confirm; past imports                                                                                | 11             |
| Run page (existing)                   | Unit tested; Function and server results                                                                         | 10, 13         |
| Dialog Manage features                | Add, rename and retire server features                                                                           | 14             |

- New: `apps/web/src/features/catalog/` (one page component per route, pure `*-model.ts` files with
  tests) and services `catalog.ts`, `catalog-imports.ts`, `app-versions.ts` with keys in `keys.ts`.
- Reused: `FilterBar`, `QuickViews`, `SortableHead`, `UnderlineTabs`, `StatusPill`, `MonoId`,
  `ScrollEdges`, `RowMenu`, and the step layout of `features/import` (its case-specific parts are not
  shared). The matrix is a plain `<table>`, an allowed exception in `docs/conventions.md`.
- Changed: `features/plans/new-run-form.tsx`, `features/runs/new-run-dialog.tsx`,
  `features/runs/run-test-setup.tsx` (Unit tested), a new section Function and server results on the run page,
  `features/plans/plan-detail-page.tsx` (units list).
- Use in test plan writes `test_plan_units`, not the Device under test table: that table follows the
  runs until someone edits it, and it is part of the printed plan.
- **Not drawn yet:** the correction dialog, the propose dialog, Edit first on a proposal, the App versions
  list, past imports, choosing a plan for Use in test plan, the units list in the plan, and the Server
  team switch in user administration (next to Technician). Each round starts with mockups of its own
  missing parts and the owner's approval of them.
- Every page ships with its ⓘ help and Thai texts; the coverage tests require them.

## 10. Migration

- One migration per round, only new tables and one new column on `users`. No existing row changes.
  Constraints that Prisma cannot express (checks, partial and `NULLS NOT DISTINCT` unique indexes, the
  exclusion constraint) are written in SQL, like the check on `devices`.
- New notification kinds (`catalog_proposal`, `catalog_proposal_decided`) go in their own migration
  before they are used. Lead and manager of the run's project are notified of a proposal; the proposer
  is notified of the decision. A proposal without a run only shows in Approvals.
- **Old free-text environments are not converted.** Labels differ in spelling (`SW ID`, `EPPROM ID`,
  `SW OD` ...; see `packages/excel/src/import/synonyms.ts`) and nobody can check them now. Old runs keep
  their text and show "Configuration not recorded". For a run in an open plan the form offers the
  values it recognises; a person confirms. Completed plans stay as they are.
- The per-project device library, `devices.model`, `stands.current_model` and QR stickers do not
  change.
- Deploy with `pnpm db:deploy`. New tables must be added to `packages/database/src/tables.ts`; each
  round adds its migration to the list in the root `CLAUDE.md`.

## 11. Edge cases

| Case                                                             | Rule                                                                                                                   |
| ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| A code fits two models (ACU\*\*X and ACU1\*\*X both fit ACU125X) | `**` stands for digits only. An existing class code wins; otherwise no match and the person chooses                    |
| Two classes share a configuration, one record is wrong           | Only the ticked class and runs move; the other keeps the record                                                        |
| A correction gives IDs that already exist                        | The existing configuration is used; no duplicate                                                                       |
| New firmware starts before a date already recorded               | Refused if periods would overlap; the message names the period to change                                               |
| Two runs on one configuration disagree                           | The newest by test date counts; both are listed. A wrong one can be withdrawn with a reason                            |
| Run or project deleted                                           | The result stays with the copied run code, marked "run deleted". The run snapshot goes with the run                    |
| Run has no test date                                             | The day the result was recorded is used                                                                                |
| Spec corrected or changed by import after a test                 | Status is worked out again; no test result changes. The preview names tested functions that will now differ            |
| Discontinued or retired model in a new run                       | Discontinued: allowed with a warning. Retired: not offered; old runs unaffected                                        |
| App version renamed or its order changes                         | Models point at the version, not at text. The change is in the history                                                 |
| Server team needs an app version that is not in the list         | A lead, manager or admin adds it; the server team cannot                                                               |
| IDs marked as corrected are later read for real                  | They can be proposed again; approval clears the mark                                                                   |
| Feature on for one market, off for all others                    | The market row wins. Without a chosen market the screen names the markets                                              |
| Server check without a market where markets differ               | The form requires the market                                                                                           |
| New class added after a feature was set for the whole model      | The new class is Not recorded, not Off, so the model shows Some classes until someone sets it                          |
| Lead or manager who reviews is not in the run's project          | May record Unit bug with a note; the defect is linked later by a lead or tester of that project                        |
| Manager of the run's project reviews                             | The review route creates the defect; other defect rights do not change                                                 |
| Proposal rejected after its plan was completed                   | The run cannot be read again (`PLAN_LOCKED`). Completing warns first; the approver can correct the IDs while approving |
| Two configuration changes for one class on the same day          | The second replaces the first in that period; both are in the history                                                  |
| Two runs have the same code                                      | Each row keeps plan document number and project key; people outside see different evidence numbers                     |
| Unit of a plan has no configuration yet                          | Allowed; it shows Not recorded until the class gets one                                                                |
| The last lead or manager role of a person is removed             | Catalog edit right ends at the next request; the history keeps the name                                                |

## 12. Acceptance criteria

1. The unique constraint refuses a second configuration with the same four IDs, also when some are not
   recorded.
2. Recording new firmware for ACU35X from a date closes the old period on that date; both are listed,
   and ACU25X is unchanged.
3. A tester's unknown IDs create one waiting proposal, and the class keeps its current configuration
   until approval. The same tester gets 403 on approve.
4. After the correction EE-2261 to EE-2216 on ACU50X, a run in a completed plan still shows EE-2261 as read, links
   to the new configuration and shows who corrected it. Its `test_runs` row and Excel report are
   unchanged.
5. A correction for ACK35D only does not change ACU25X on the same configuration.
6. A tested Not supported against a Read/Write spec shows "Differs from spec" with the run code, appears
   in the review list, and the spec value in the database is unchanged.
7. The same configuration with different results in ACU\*\*X and ACK\*\*D shows a warning on both and
   keeps both results.
8. A result on a Develop configuration is not in the final count, also after the label becomes Final.
9. A model can be Current and Planned for 1.1.8 at once. Moving it to 1.2.0 without a reason is refused;
   with a reason the history shows who, when, from, to and why.
10. A feature on from 1.1.8 reads Off for app version 1.1.7 and On for 1.1.8. With two of three classes
    on, the model reads Some classes. A class without a record reads Not recorded, not Off. A save with
    several changes is stored completely or not at all.
11. "Does not work in RUN-12" against On shows "Test differs from server" and leaves the server value
    as it was.
12. A server team account can edit server features and gets 403 on models, configurations, spec, app
    versions, import and approvals. Deleting a used feature gives 409; retiring works.
13. A lead and a manager of any one project can edit; a developer, tester and viewer cannot; a technician
    gets 403 on every catalog route.
14. A user outside the project gets the run code, date and evidence number, but no project, plan, link,
    tester, notes or defect key, on every route that returns evidence. Two runs called RUN-11 in
    different plans stay two separate results, also after both runs are deleted. A `run_id` of a project
    where the caller is not a tester gives 404.
15. Import preview writes nothing. A blank cell over a known value changes nothing unless ticked.
    Importing the same file twice gives no changes and no questions the second time, also when the
    person kept the typed ID the first time.
16. A model missing from a file is flagged and keeps all its data; the flag clears when it returns.
17. Compare never lists a class with a missing ID as covered. Use in test plan adds units to the plan
    and creates no run.
18. No page shows a status by colour or O/X/triangle alone.
19. A used model, class, configuration, function or version cannot be deleted.
20. Every page is compared with its approved mockup (v4, or the one made at the start of the round) by
    screenshot, in English and Thai.
21. A manager of the run's project can choose Unit bug and gets a defect; the same manager still gets
    403 on the normal create-defect route.
22. A re-run and a copied run have the class but no confirmed IDs until the tester confirms them.
23. The database refuses overlapping periods, two waiting proposals with the same content, two planned
    rows for the same function and the same server check twice.

Tests: pure rules in `packages/shared`, the reader in `packages/excel`, services as unit tests, and one
e2e file per area with each allowed and refused role (like `apps/api/test/manager-role.e2e-spec.ts`).

## 13. Build order

Sizes compare rounds with each other: S = one screen or rule, no new table; M = one area with tables,
API and screens; L = several areas that must land together. Each round ends with tests, screenshots
beside the mockup and something the team can use.

| Round | Content                                                                                                                                     | Usable result                                | Size | Needs   |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | ---- | ------- |
| 0     | Owner answers open point 1, approves mockup v4 (TH and EN) and answers the other open points before the round they name                     |                                              | S    |         |
| 1     | Rights, guard, `MeDTO` flags, `catalog_changes`, models and classes: list, model page, add, edit, retire, history, menu                     | One shared model list with market status     | M    | 0       |
| 2     | Configurations, periods, labels, new firmware, correction by lead or manager                                                                | SW/EEPROM per class with history             | M    | 1       |
| 3     | Functions, declared spec, Excel import with preview, import history, function matrix (declared), function filter                            | The workbook content searchable in TMT       | L    | 2       |
| 4     | Compare SW/EEPROM, suggested units, Use in test plan                                                                                        | Which units to test, listed in the plan      | M    | 2, 3    |
| 5     | App version list, app support per model with moves and history, App support plan page                                                       | App plan per version                         | M    | 1       |
| 6     | Server team flag, server features, markets, versions, roll-up                                                                               | Server team keeps its own data               | M    | 1, 5    |
| 7     | Unit tested on runs with snapshot, suggestions from old text, proposals, approval page, notifications, correction with runs                 | Every new run names its exact firmware       | L    | 2       |
| 8     | Tested results, Confirmed and Differs, review with defect or spec correction, cross-model warning, server checks, tested view in the matrix | Proof per configuration, differences handled | L    | 3, 6, 7 |

Rounds 5 and 6 do not depend on 2 to 4 and can move up if the owner wants them first. In round 4 the
cross-model warning compares declared specs; tested results join it in round 8.

Each round starts with mockups of the parts in section 9 that are not drawn yet.

With each round: update `docs/architecture.md` (module table, data model), the manuals and `PENDING.md`.

## 14. Out of scope

- Links from requirements or test cases to a function; results are typed in the run panel, not worked
  out from cases.
- New project roles.
- More than one unit per run.
- Server features keyed by configuration (the table allows adding it later).
- Reading the server, or a device, automatically.
- Export of the model list. Nobody asked for it; it can be added later.
- Changing or replacing the device library, devices or stands. Showing the matching catalog model
  inside them (a screen of mockup v3) is not in the approved brief.
- Spec documents with versions (PENDING A28): separate work after this, drafts in
  `docs/mockups/drafts/spec-library/`.

## 15. Open points for the owner

Each has a default; work continues with it unless the owner says otherwise.

| #   | Question                                                                                                                    | Default                                                                                                   | Before round |
| --- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | **Answer first, mockup 11 depends on it.** The workbook has one SW ID and one EEPROM ID column. Are they indoor or outdoor? | Indoor. Outdoor stays Not recorded until someone types it, and until then Compare cannot cover that class | 0            |
| 2   | Does every class have all four IDs? A unit without an outdoor EEPROM would never be complete                                | Yes, every class has four. If not, a "does not exist" value is added                                      | 2            |
| 3   | Can Develop firmware be current at the same time as Final for one class?                                                    | No, one at a time. Approving a Develop reading makes it the current one from that date                    | 2            |
| 4   | When a Develop configuration becomes Final with the same IDs, do its old results count as final?                            | No, test again                                                                                            | 8            |
| 5   | What does the tested state Planned mean: planned to be tested, or planned in a later firmware?                              | Planned in a later firmware; set by lead or manager with a note                                           | 8            |
| 6   | Read only in the spec, but the test shows it can also be set. Is that a difference?                                         | Supported counts as Confirmed; the tester writes it in the note                                           | 8            |
| 7   | Is there one app with one version list, or several (platforms, markets)?                                                    | One list                                                                                                  | 5            |
| 8   | Must a run name its unit before the plan can be completed?                                                                  | No, only a warning                                                                                        | 7            |
| 9   | May technicians read the catalog? They install units on stands                                                              | No, stands only as today                                                                                  | 1            |
| 10  | The GPS Interlock column holds manual links but GPS Interlock is also a server feature                                      | Links go to the manual link; the server team types on/off                                                 | 3            |
| 11  | Who may press Use in test plan? The brief says the lead decides                                                             | Lead of that project and admins; not managers, who cannot edit plans today                                | 4            |
| 12  | May testers also propose corrections of other data than IDs (for example the spec)?                                         | No. A wrong spec shows up as Differs from spec                                                            | 7            |
| 13  | The brief does not name the developer role. What may developers do?                                                         | Read only                                                                                                 | 1            |
| 14  | Who gets a notice when a proposal waits?                                                                                    | Lead and manager of the project of the run, and the count on the Approvals menu                           | 7            |
| 15  | A manager cannot create defects today. May a manager do it from "Unit bug"?                                                 | Yes, only there and only in own projects                                                                  | 8            |
| 16  | Does a correction made by a lead or manager need a second person?                                                           | No. It applies at once, with a reason and history                                                         | 2            |
| 17  | Can one model be sold in several markets?                                                                                   | Yes, a list per model; the workbook adds its one market                                                   | 1            |
| 18  | Is a reference number such as FAM-07 useful beside the model code?                                                          | Yes, given by the system. If not, it is removed from the screens                                          | 1            |
| 19  | May testers of other projects see only the run code, date and result, without plan and project?                             | Yes                                                                                                       | 7            |
