# Plan: system-wide product catalog

Status: direction approved 2026-12-21; updated the same day for the owner's answers after the design review of mockups v4 and for the approved choose-units design. Mockups v4.1 still need the owner's approval. No code before that.

- Decision record: [ADR-011](../../adr/011-system-wide-product-catalog.md)
- Choosing units in a test plan: [approved design](../specs/2026-12-21-choose-units-to-test-design.md), called "the design" below. It wins over this plan for that page. Its rule table is not copied here.
- Design review of mockups v4: [REVIEW.md](../../mockups/drafts/product-catalog-v4/REVIEW.md) (ids M-01 to M-72)

## 1. Goal

One list of AC models, shared by every project, that answers what the team looks up by hand today:

| Question                                                        | Where it is answered                                  |
| --------------------------------------------------------------- | ----------------------------------------------------- |
| Is this model new, on sale or discontinued?                     | AC models, model page                                 |
| Which sizes does it have, and which SW/EEPROM is in each one?   | Model page, Classes tab                               |
| Which units use this SW or EEPROM number?                       | Filter SW/EEPROM on AC models and Function support    |
| Which SW/EEPROM did it have before, and who changed the record? | Model page, Classes and History tabs                  |
| Which functions should it have, and which are proven by a test? | Model page, Functions tab; Function support           |
| What must be tested again now that the set is Final?            | Model page, Functions tab; Function support           |
| Does the app support this model, or in which version will it?   | Model page, Status and app plan tab; App support plan |
| Is Energy monitoring (or Air card ...) on for it on the server? | Model page, Server features tab; Function support     |
| Which units have the same SW number, and how do they differ?    | Compare SW/EEPROM                                     |
| Which units must I test, and which can be left out?             | Test plan, Choose units to test                       |
| Exactly which SW/EEPROM was tested in this run?                 | Run page                                              |

## 2. Words

| Word                          | Meaning                                                                                                                                        | Example                               |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------- |
| Model                         | The code with `**`, one row pair in the workbook                                                                                               | ACU\*\*X                              |
| Class (คลาส)                  | One size inside a model                                                                                                                        | ACU25X, ACU35X, ACU50X                |
| SW/EEPROM set (ชุด SW/EEPROM) | One set of four IDs: SW indoor, SW outdoor, EEPROM indoor, EEPROM outdoor, labelled Develop or Final. `configuration` in code and in this plan | SW-4120 / SW-5120 / EE-2214 / EE-3310 |
| Change point                  | Something that changed in the unit between Develop and Final of the same set, with a decision to test it again or not                          | Eco: read only, now Read/Write        |
| Function                      | A unit function: a mode, special mode, swing ...                                                                                               | Cool, Dry                             |
| Control path                  | How the function is used: App or Remote. Always kept apart                                                                                     |                                       |
| Declared spec                 | What the workbook says about a function                                                                                                        | Read/Write                            |
| Seen value                    | What a tester saw in a run, in the words of the spec                                                                                           | Read/Write                            |
| App version                   | A version of the app in one system-level list for all projects. Not a project Release                                                          | 1.1.8                                 |
| Firmware                      | Only the firmware of the Wi-Fi adapter. Part of the run environment, never of the SW/EEPROM set                                                | Adapter firmware 3.6.0                |

Three sources are never mixed: **unit** functions, **app** support of the model and **server** features. Each has its own tables, words and page area.

**Adapter.** Adapter generation and adapter firmware stay in the free fields of the run environment. They are shown there and beside the run code where evidence is opened, apart from the four IDs, only to people who may open the run. A new adapter firmware never creates a set, closes a period or marks a function for testing. It has no catalog table.

## 3. Data model

New tables in `packages/database/prisma/schema.prisma`. Usual audit columns (`created_by_id`, `updated_by_id`, both `SetNull`, and timestamps) are left out below. Enum values are mirrored in `packages/shared/src/enums.ts`.

### 3.1 Models, classes, SW/EEPROM sets

| Table                            | Key columns                                                                                                                                                                                                                                                                                                                                                             | Unique and indexes                                                                                                                                                                     |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `catalog_models`                 | `code`, `code_key` (normalised), `ref_no` (FAM-01 ..., given once by the system, never reused), `markets` (text array), `market_status` (new, current, discontinued), `gen`, `fitment` (built_in, option, unknown), `remote_code`, `manual_url`, `remark`, `workbook_sw_id` and `workbook_eeprom_id` (what the last file said), `retired_at`, `missing_since_import_id` | unique `code_key`; unique `ref_no`; index `market_status`                                                                                                                              |
| `catalog_sizes`                  | `size`, `sort_order`, `retired_at`. The list of allowed classes; editors add to it                                                                                                                                                                                                                                                                                      | unique `size`                                                                                                                                                                          |
| `catalog_classes`                | `model_id`, `size_id`, `code` and `code_key` (made from the model code), `market_status` (null = same as the model), `is_reference`, `retired_at`                                                                                                                                                                                                                       | unique (`model_id`, `size_id`); unique `code_key`; partial unique `model_id` where `is_reference`                                                                                      |
| `catalog_configurations`         | `sw_indoor`, `sw_outdoor`, `eeprom_indoor`, `eeprom_outdoor` (all `''` = not recorded), `label` (develop, final), `finalised_at` and `finalised_by_id` (change points reviewed; null = no review), `corrected_to_id`, `retired_at`                                                                                                                                      | unique on the four IDs; index `sw_indoor`; check: at least one ID is filled                                                                                                            |
| `catalog_class_configurations`   | `class_id`, `configuration_id`, `valid_from` (null = start not known), `valid_to` (null = current; the day the next one starts), `source` (workbook, manual, run), `import_id`, `proposal_id`                                                                                                                                                                           | partial unique `class_id` where `valid_to` is null; exclusion constraint on `class_id` + `daterange(valid_from, valid_to)`; index `configuration_id`; check: `valid_from` < `valid_to` |
| `catalog_change_points`          | `configuration_id` (`Restrict`), `text`, `decision` (test_again, no_new_test), `reason`, `sort_order`, `decided_by_id`, `decided_at`, `withdrawn_at`                                                                                                                                                                                                                    | index `configuration_id`                                                                                                                                                               |
| `catalog_change_point_functions` | `change_point_id` (`Cascade`), `control_path` (app, remote), `function_id` (`Restrict`)                                                                                                                                                                                                                                                                                 | primary key on all three; index `function_id`                                                                                                                                          |

- IDs are trimmed and put in upper case by one shared function before they are stored or compared.
- "Not recorded" is an empty text, not null, so the plain unique constraint covers all four columns. The schema already uses `@default("")` this way.
- One class uses one set at a time (open point 2).
- **Periods.** `valid_to` is the first day that no longer counts. A start that is not known counts as "always before". Periods may not overlap: the exclusion constraint (raw SQL, extension `btree_gist`) refuses it in the database. Import, approval, correction and a new set all go through one function, `setClassConfiguration(tx, ...)`, which locks the class row first.
- **Two changes on one day.** If the current period also started that day, its set is replaced instead of closing a period with no days in it. The history keeps both changes.
- The reference class is the size the workbook IDs belong to. Admins, leads and managers can move it to another class; IDs already recorded stay where they are. The stored workbook IDs are cleared, so the next import compares the file with the new reference class.
- The four IDs are never changed by `PATCH`; they change through the correction in 3.7. The label is chosen when a set is first recorded and later changes only through 3.6.

### 3.2 Unit functions

| Table                      | Key columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Unique and indexes                                                                                                                                                                                                                                                                                                                                                                                                                         |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `catalog_functions`        | `group_name`, `group_order`, `name` (English), `name_th` (optional), `sort_order`, `retired_at`                                                                                                                                                                                                                                                                                                                                                                                                       | unique (`group_name`, `name`)                                                                                                                                                                                                                                                                                                                                                                                                              |
| `catalog_function_headers` | `header_key` (group + function name as the workbook writes them, normalised), `function_id`. A function can have several, so "same as" in an import is asked once                                                                                                                                                                                                                                                                                                                                     | primary key `header_key`; index `function_id`                                                                                                                                                                                                                                                                                                                                                                                              |
| `catalog_specs`            | `model_id`, `control_path` (app, remote), `function_id`, `value` (read_write, read_only, not_supported, unknown), `workbook_value` (what the last file said; null = never in a file), `source` (workbook, manual), `import_id`                                                                                                                                                                                                                                                                        | unique (`model_id`, `control_path`, `function_id`)                                                                                                                                                                                                                                                                                                                                                                                         |
| `catalog_function_results` | `configuration_id` (null while the proposal waits), `model_id`, `class_id` (null only for planned), `control_path`, `function_id`, `result` (read_write, read_only, not_working, planned), `label_at_test`, `tested_on`, `app_version_id` and `app_version_text`, **evidence** (see below), `note`, `review_decision` (unit_bug, spec_wrong, test_wrong), `reviewed_by_id`, `reviewed_at`, `review_note`, `defect_id` (`SetNull`), `defect_key`, `withdrawn_at`, `withdrawn_by_id`, `withdraw_reason` | partial unique (`run_id`, `control_path`, `function_id`) where `run_id` is not null and `withdrawn_at` is null; partial unique (`configuration_id`, `model_id`, `control_path`, `function_id`) where `result` is planned and `withdrawn_at` is null; check: planned has an empty `run_code` and no class, any other value has both; index (`configuration_id`, `model_id`, `control_path`, `function_id`); index (`function_id`, `result`) |

- The result stores what was **seen**, never "as the spec says", because the spec can be corrected later. "Confirmed", "Differs from spec", "Test again" and "Not verified" are worked out when read, by the rules in section 4.
- `label_at_test` comes from the unit link of the run (3.5, rule in 8.1), not from the label the set has today. A result typed late in a run that started on Develop is a Develop result.
- **Evidence.** A run code is unique only inside one test plan, so RUN-11 can exist many times. Every row that names a run (results, server checks, proposals, unit decisions) therefore keeps `run_id` and `run_project_id` (both `SetNull`) and text copies of `run_code`, `run_plan_doc_no` and `run_project_key`. The server copies them from the run; the request cannot set them. An empty `run_id` with a `run_code` reads "run deleted". Section 5 says who sees which part.
- Results have no files of their own. Pictures and videos stay on the run and on the defect.
- If a tester changes or clears a result that was already reviewed, the review columns are cleared and a new difference returns to the review list. The old decision stays in the history; a defect made from it is not touched.

### 3.3 App support

| Table                  | Key columns                                                                                                                                                     | Unique and indexes                                                                                                            |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `app_versions`         | `name`, `sort_key` (made by the shared version compare function), `target_on` (planned release date), `released_on` (null = not released), `note`, `retired_at` | unique `sort_key`                                                                                                             |
| `catalog_app_supports` | `model_id`, `status` (supported, planned, not_planned), `since_version_id`, `planned_version_id`, `note`                                                        | unique `model_id`; index `planned_version_id`; checks: supported needs `since_version_id`, planned needs `planned_version_id` |

- A new `target_on` is written to the history like any other change, because it moves the date of every model planned for that version.
- **Release link.** `releases` gets `app_version_id` (null, `Restrict`, indexed). It is proposed when the release name matches a version name and saved by a person. The app version of a plan or run is the one of the plan's release.

### 3.4 Server features

| Table                        | Key columns                                                                                                                                                                      | Unique and indexes                                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `catalog_server_features`    | `name` (English), `name_th` (optional), `name_key`, `sort_order`, `retired_at`. Starts with Energy monitoring, Air card, GPS Interlock, Service linkage                          | unique `name_key`                                                                                                                  |
| `catalog_server_enablements` | `class_id`, `feature_id`, `market` (`''` = all markets), `enabled`, `from_version_id` (null = every version), `note`                                                             | unique (`class_id`, `feature_id`, `market`); index `feature_id`                                                                    |
| `catalog_server_checks`      | `class_id`, `configuration_id`, `feature_id`, `market`, `app_version_id`, `works`, `tested_on`, evidence as in 3.2, `note`, `withdrawn_at`, `withdrawn_by_id`, `withdraw_reason` | partial unique (`run_id`, `feature_id`, `market`, `app_version_id`) where `withdrawn_at` is null; index (`class_id`, `feature_id`) |

- "All classes" in the edit panel writes one row per class.
- No row means **Not recorded**, never Off. Off is a value that somebody chose. **Clear** deletes the row, so a class or a market exception goes back to Not recorded; the history keeps the old value.
- The app version of a server check is preselected from the plan's release; the tester can pick another one.
- If the server later registers features per SW/EEPROM set, a nullable `configuration_id` is added and the unique constraint becomes `UNIQUE NULLS NOT DISTINCT` on the four columns (PostgreSQL 15+, raw SQL). A normal unique constraint is not enough: it accepts duplicate rows when the column is null.

### 3.5 Proposals, history, imports and project links

| Table                | Key columns                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Unique and indexes                                                                                                    |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| `catalog_proposals`  | `kind` (new_configuration, id_correction), `class_id`, `configuration_id` (the wrong one, for a correction), the four proposed IDs, `label`, `valid_from`, `reason`, evidence as in 3.2, `status` (waiting, approved, rejected, withdrawn), `decided_by_id`, `decided_at`, `decision_note`                                                                                                                                                                                                                                                                                   | partial unique (`class_id`, the four IDs) where `status` is waiting; index (`status`, `created_at`); index `class_id` |
| `catalog_changes`    | `operation_id` (the same for all rows of one action), `model_id` (null for shared lists; `SetNull`), `model_code` (copied), `class_id` (null = not about one class; `SetNull`), `entity_type`, `entity_id`, `action`, `before` and `after` (JSON), `reason`, `source` (manual, workbook, proposal), `import_id`, `proposal_id`, `user_id`, `at`. Only ever added to                                                                                                                                                                                                          | index (`model_id`, `at`); index `operation_id`; index (`entity_type`, `entity_id`, `at`)                              |
| `catalog_imports`    | `file_name`, `sha256`, `sheet`, `stats`, `decisions` and `diff` (JSON), who, when. The file itself is not kept                                                                                                                                                                                                                                                                                                                                                                                                                                                               | index `created_at`                                                                                                    |
| `run_configurations` | `run_id` (primary key, `Cascade`), `class_id` (`Restrict`), `configuration_id` (`Restrict`, null = no set known), `proposal_id`, `source` (at_test, copied, later), `label` (the one that counts); **snapshot**: `model_code`, `class_code`, the four IDs as read, `label_read`; `linked_by_id`, `linked_at`                                                                                                                                                                                                                                                                 | index `configuration_id`; index `class_id`; check: `later` has the indoor SW as read and no proposal                  |
| `test_plan_units`    | `plan_id` (`Cascade`), `class_id` (`Restrict`), `configuration_id` (`Restrict`; null when the class has none), `class_code`, `sw_indoor` and `app_version_name` (copied at the decision), `decision` (test, left_out), `suggestion` (must_test, consider, can_leave_out) and `reasons` (JSON of codes and values) at that moment; evidence as in 3.2 plus copies of its class code, SW number, app version, test date and suite; `stands_in_unit_id` (a unit of the same plan, `SetNull`) with `stands_in_class_code`; `reason`, `decided_by_id`, `decided_at`, `sort_order` | unique (`plan_id`, `class_id`); index `run_id`; check: left_out has a `reason`                                        |

Also three columns on existing tables: `users.is_server_team` (boolean, default false), next to `is_technician`; `releases.app_version_id` (3.3); and `test_plans.unit_markets` (text array, empty by default), every market that was in the filter when a decision was saved. A decision made without a market filter adds nothing. It is needed to say how many units are not decided yet (8.3, open point 17).

That is **21 new tables**: 7 in 3.1, 4 in 3.2, 2 in 3.3, 3 in 3.4 and 5 here.

`run_configurations` is its own table, not columns on `test_runs`, so that a catalog correction or a later link never writes to a run of a completed plan. The existing `imports` table cannot be reused because its `project_id` is required.

### 3.6 From Develop to Final: change points

"Change to Final" is one operation on one set. The four IDs stay the same and no period closes. A class that gets **other** IDs is a separate event: the new set starts as not tested, nothing is carried over and no change points are asked (open point 1).

**Who and when.** Admin, lead or manager of any project, from the menu of the set on the Classes tab. The change points are part of the same dialog and are saved in the same transaction, so nothing stays undecided. A tester cannot do it.

**The step**

1. The dialog names every class and model that uses the set, because the decision is valid for all of them.
2. The person lists the change points. Each has a text, the functions it touches with App, Remote or both (both are ticked first, open point 3), a decision and a reason. _Test again_ needs at least one function; "All functions" is one press. _No new test_ may have none, for example indoor fan speed tuning.
3. If nothing changed, the person ticks "Nothing changed in the unit". Without a change point or this tick, the button stays disabled.
4. Before saving, the dialog shows the effect: which functions become Test again and how many results are carried over.
5. Saving sets `label` to final, fills `finalised_at` and `finalised_by_id`, and writes the points and the history.

A function that was named by one point as Test again and by another as No new test is Test again. A new mode that is not in the function list is added there first (Manage lists). The step never changes the declared spec; it offers a link to edit it.

**What it does to results**

| Function on the set that is now Final  | Shown                                                  | Counts as final |
| -------------------------------------- | ------------------------------------------------------ | --------------- |
| Not marked, has a Develop result       | That result, "Carried over from Develop, RUN-9"        | yes             |
| Marked, no result with label Final yet | **Test again**, the Develop result readable beside it  | no              |
| Marked, has a result with label Final  | The Final result; the Develop one in the older results | yes             |
| Marked, never tested                   | **Test again**, without an older result                | no              |

- Only a result whose `label_at_test` is Final clears Test again, for its own model, path and function. When two models use the set, each needs its own result.
- A run that started on Develop keeps that label. To test again, the tester makes a re-run or a new run, where the unit is confirmed as Final. The run page says so when the set became Final in the meantime.
- An open difference from spec on a function marked Test again leaves the review list and its count; the new result decides. A difference on a function that is not marked is carried over with its decision.
- If the result that cleared Test again is withdrawn, the function is Test again once more.

**Later changes.** The points of a Final set can be edited with a reason; the results are worked out again. "Back to Develop" is for a wrong decision and needs a reason: it clears `finalised_at`, withdraws the points, and gives the runs and results that were taken as Final on this set the label Develop. The snapshots keep `label_read`, and the run page shows "Read as Final, corrected to Develop". The next change to Final asks for the change points again.

**No back door.** An approval, an import or a new period that meets an existing Develop set uses it with its label. When the proposal says Final, the approver is told and opens "Change to Final" from there. A set that is Final without a review but holds Develop results (after an ID correction) reads "Change points not reviewed"; those results do not count until someone does the step.

**In history, Compare and the matrix.** Every change point, decision and later edit is a row in `catalog_changes`, also shown on the History tab. Compare shows the Develop or Final label of each tested set and the number of functions to test again. The matrix has its own cell state (4.1).

### 3.7 History, retire and corrections

- **History.** One helper, `recordChange(tx, ...)`, writes who, when, before and after to `catalog_changes` in the same transaction as the change, plus the usual one-line `ActivityLog` entry with `projectId: null`. Every history view reads `catalog_changes` and shows date **and time**.
  - One row per changed value: an import that changes five spec cells writes five rows, and a change for all classes writes one row per class. The screen joins rows of one `operation_id` that have the same before and after ("all classes").
  - A change to a set that classes of several models use writes one row per model. App versions, sizes, functions and server features belong to no model: `model_id` is null, and their history opens from the list where they are managed.
  - A proposal writes a row when it is made; the screen reads "waiting" from the proposal itself.
- **A reason is required** for: an ID correction, a rejected proposal, a moved app version, a corrected spec, a withdrawn result or check, every change point decision, a later edit of change points, Back to Develop, and leaving out a unit (filled in when the suggestion is Can be left out).
- **Delete or retire.** A model, class, size, set, function, app version or server feature that anything uses cannot be deleted (409 with a stable code), only retired. The dialog names how many models or releases use it. Retired records leave the pick lists but stay in runs, reports and history, are listed in a closed group "Retired" and can be restored. An unused one may be deleted by an editor; its history rows stay, with the copied model code. Retired is housekeeping; Discontinued is a market fact. They are separate.
- **A new set** closes the current period and opens a new one. The old set and its results stay. While a proposal waits for the class, the Classes tab offers Review as its action; New set stays in the menu and first says that a request is waiting.
- **Wrong ID record.** One operation, used both by an approved proposal and by an admin, lead or manager directly. A direct correction needs only a reason, no second person.
  1. The class in the proposal, its period, runs and results are selected from the start. Only when other classes use the same wrong record does the dialog open a list, where the person ticks which of those were also a wrong reading. Classes that really have those IDs stay.
  2. The server finds the set with the right four IDs or creates it with the same label.
  3. The selected class periods, run links and results move to the right set. Results keep their `label_at_test`. The run **snapshot is not touched**, so the run still shows what was recorded in it.
  4. If nothing uses the wrong set any more, `corrected_to_id` is set and it leaves the pick lists. It is never deleted.
  5. The run page shows "Recorded as EE-2261, corrected to EE-2216 by Demo Lead" with the date.
- **A rejected request.** A correction that was asked for on the Classes tab and is rejected changes nothing: the record, its runs and their results stay as they are. A reading typed in a run is different: when it is rejected, the results of that run do not count until the unit is read again (8.1).
- **Filling in a missing ID** later is the same operation. A class that shares the incomplete record is not changed unless it is ticked.

## 4. Rules for what a screen shows

Written as pure functions in `packages/shared/src/logic/catalog/` and used by both API and web.

### 4.1 Function: declared spec against what was seen

The tester records one of three values: **Read/Write** (อ่านและสั่งได้), **Read only** (อ่านได้อย่างเดียว) or **Does not work** (ใช้ไม่ได้). The first two are the owner's status Supported, the third is Not supported. The spec and the seen value use the same words, so they can be read side by side.

| Workbook mark | Declared spec | Seen: Read/Write       | Seen: Read only        | Seen: Does not work        | Nothing counts yet           |
| ------------- | ------------- | ---------------------- | ---------------------- | -------------------------- | ---------------------------- |
| O             | Read/Write    | Confirmed              | **Differs from spec**  | **Differs from spec**      | Not verified                 |
| triangle      | Read only     | **Differs from spec**  | Confirmed              | **Differs from spec**      | Not verified                 |
| X             | Not supported | **Differs from spec**  | **Differs from spec**  | Confirmed: not supported   | Not verified                 |
| blank         | Not known yet | Supported, no spec yet | Supported, no spec yet | Not supported, no spec yet | Not verified, spec not known |

- Not verified always shows the spec beside it. "Confirmed: not supported" is not green, on any screen.
- **Counting.** A group row or header says how many results count now: "10 of 13 tested". A result that differs is counted there and named again as "To review 1". A function that is Test again is **not** counted, although its older result can be read; it stands beside as "Test again 1", so a closed group never hides it.
- **One press.** "As the spec says" records the matching value: Read/Write, Read only or Does not work. With an unknown spec there is no such button; the tester picks one of the three. The screen shows the value that will be saved.
- An unknown spec is information, not a difference: it is not in the review list. A lead or manager can take the seen value over as the spec.
- **Which result counts.** Key: set + model + control path + function. A Final result beats a Develop one; within the same label the newest test date wins, then the one recorded last. A withdrawn result, or one whose proposal waits or was rejected, does not count. Older ones stay visible.
- **Label.** On a set that is still Develop, the status is shown with the label Develop and is not in the final count. On a Final set, Develop results count as described in 3.6.
- Planned is set by an editor without a run, for a function that comes in a later version of the unit. It shows only while there is no tested result.
- **Different values in two models with the same set** is an information line on both, with both run codes. Both are kept. It is not in the "Needs attention" count and has no decision buttons. Sets with a missing ID are not compared this way.
- Status is always written in words. O, X and triangle appear only as the legend of the import.

**A difference from spec** goes to the review list. The lead or manager opens one decision panel, the same on the Functions tab and on the approvals page. Nothing is preselected and one button confirms:

| Decision           | What happens                                                                                                                                        |
| ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit bug           | Create a defect, link one, or only leave a note. The status stays Differs from spec, drawn as settled with the defect key, and is no longer counted |
| Spec is wrong      | Choose the new spec value; the panel lists the classes that would then differ. Changes the spec for the whole model, with a reason                  |
| The test was wrong | Withdraws the result with a reason. The older result counts again, if there is one. The run and its report do not change                            |

A test never changes the spec by itself.

**One cell for a whole model** (Function support, one model + control path + function). It uses the current set of every class that is not retired. The first line that fits is shown:

| Order | Shown                      | When                                                                                      |
| ----- | -------------------------- | ----------------------------------------------------------------------------------------- |
| 1     | Differs from spec (n of m) | The result that counts differs for any class, also when it is already decided as Unit bug |
| 2     | Test again (n of m)        | Any class is Test again                                                                   |
| 3     | Confirmed, all classes     | Every class is confirmed on a Final set, also by a carried-over result                    |
| 4     | Confirmed, n of m classes  | At least one class is confirmed on a Final set                                            |
| 5     | Planned in the unit        | Any class is planned                                                                      |
| 6     | Tested, spec not known     | Any class has a result, but the spec is blank                                             |
| 7     | Not verified               | Everything else, also a class that was only confirmed on a Develop set                    |

When the spec is Not supported, lines 3 and 4 read "Confirmed: not supported". Lines 3 and 4 must look different from each other, not only by a small detail. In the matrix the tested answer has its own icon and words (ban with a tick, "Confirmed none" / "ยืนยันแล้วว่าไม่มี"); a spec that says Not supported and was not tested reads "None" / "ไม่มี" in a dashed frame. Every mark on the page is in the key below the table.

### 4.2 App support and market status

- The two facts are independent; every combination is allowed (for example Current + Planned for 1.1.8). A class shows the market status of its model unless it has its own.
- No row yet reads "Not set". It is not counted as Not planned, because Not planned is a decision. The import never sets app support.
- **Board.** Released versions are folded into one Supported column with the version on each card. Then come the next versions, Not planned and Not set; Not set stays in view. Columns keep a fixed width and the board scrolls inside itself.
- **A version is released** when an editor fills in its release date. Its column then reads "1.1.8 is out, confirm support". Nothing becomes Supported by itself. An editor confirms each model, or all in the column, or moves the ones that missed it, with a reason. The status of a supported model can also be corrected from its card.

### 4.3 Server features

- For a class, market and app version: the row of that market wins over the row for all markets. The feature is on when `enabled` is true and the version is `from_version_id` or later. No row at all reads Not recorded.
- Roll-up to the model, over its classes that are not retired and its markets, or only the markets picked in the filter. The first line that fits is shown:

  | Order | Shown                          | When                                                                 |
  | ----- | ------------------------------ | -------------------------------------------------------------------- |
  | 1     | **Some classes** (n of m)      | On for at least one class, and at least one class is on in no market |
  | 2     | **Some markets** (their names) | On for every class, but not in every market                          |
  | 3     | On                             | On for every class in every market                                   |
  | 4     | Off                            | Off was recorded for every class and market                          |
  | 5     | Not recorded                   | Everything else                                                      |

- **Start version.** Without a chosen app version the screens show the start version: one ("from 1.1.7"), two ("from 1.1.7 or 1.1.8") or more ("from 1.1.6 to 1.1.8"). With a chosen version they show what is on in that version. A start version that is not released yet has its own words and look ("Will be on in 1.1.8"), never the look of a feature that is live.
- **Editing.** The table only reads: one row per feature with a summary. "Edit" opens one panel per feature with a line per class: On from version, Off, or Not recorded. "Set all classes" is an action in the panel. The effect is shown before saving. The market choice above the table is only a view filter; a value for one market is added and removed only in the panel ("Remove the value for this market" is the clear of 3.4).
- If the newest check in a run disagrees with the server value for the same market and version, show "Test differs from server". The server value never changes because of a test. The flag shows on the model, its Server features tab and the matrix, and disappears when a newer check agrees. It does not go to the approvals page.

### 4.4 Compare SW/EEPROM

A page to look things up without a plan. It gives **no suggestion** and has nothing to tick, because it does not know the target app version. That happens in the test plan (4.5).

- It uses the current set of each class and groups classes by the same **indoor SW number**. Inside a group it says for each unit whether EEPROM and outdoor SW are the same, different or not recorded.
- Each unit shows where it was already tested: run code, date, app version, suite and the Develop or Final label, with an older set or a run that was linked later named as such.
- Classes without an indoor SW number are listed apart, with their count.
- A group with two or more units has the button "Compare functions".

**Compare functions** (also opened from Choose units to test). Rows are the functions in the groups of the matrix, columns are the units with class code, model, EEPROM IDs and label. Switches: App or Remote, Spec or Test result, Only differences (first) or all functions. Server features are a separate last group.

- One shared function compares two units, used here and for the suggestion in 4.5.
  - **Spec view:** the same when both spec values are known and equal. A spec that is blank on one side cannot be compared.
  - **Test result view:** the same when both seen values that count are equal. A function without such a result on one side cannot be compared.
- The last line reads "Same in N of 37" for the chosen view and path; functions that cannot be compared are counted apart, never as the same.
- **For the suggestion** a function differs when the known specs differ, or when both units have a result that counts and the seen values differ, in App or Remote. A unit that was not tested yet, which is the usual case for the unit being chosen, is not a difference. A blank spec leads to line 5 of the design's table.

### 4.5 Choose units to test

The rules, the order of the suggestions, "clean" and "Check again" are in section 4 of the design. How it fits here:

- One pure function, `suggestUnit()` in `packages/shared/src/logic/catalog/unit-suggestion.ts`, takes the unit, the earlier tests, the units of the plan and the app version, and returns the suggestion, all reasons, the evidence and the notices. The API, the saved decision and "Check again" all use it. It has one test per line of the design's table.
- **SW number of an earlier test:** the one of the set the run is linked to, so corrections count; for a run linked later without a set, the number that was typed. A waiting, rejected or copied and not confirmed reading does not count.
- **Results compared:** the unit being chosen with its current set, the tested unit with the set of that run. A function that is Test again has no result that counts, so only its spec is compared; it is named as a notice.
- Line 10 of the table (Final after the test) applies when the evidence run is labelled Develop and its set is Final now: "not reviewed" is a Final set without `finalised_at`, "Test again" is any such point on the set. A run linked later without a set and labelled Develop counts as not reviewed (open point 5).
- This is about leaving out a unit for one plan, so the same indoor SW with another EEPROM can be enough. The function results in the catalog still belong to their own set and are never copied to another one.
- **Check again** is worked out when an open plan is read: only when the suggestion would now be worse than at the decision, for example after a new NG, when the evidence run is deleted, or when the unit that stands in is no longer tested. A new reason that leaves the suggestion as it was does not count. It never changes the decision.
- **After "Check again"** the lead has two buttons. _Put back_ turns the unit into Test it. _Keep left out_ is a new decision: it needs a typed reason, which is never filled in, stores the suggestion and the evidence of that moment, and clears the mark until the suggestion gets worse once more (open point 18).
- **Release without an app version:** no unit can read Can be left out, but the lead can still leave one out with a typed reason.

## 5. Who may do what

| Action                                                        | Admin | Lead or manager of any project  | Server team           | Tester of any project | Developer, viewer     |
| ------------------------------------------------------------- | ----- | ------------------------------- | --------------------- | --------------------- | --------------------- |
| Read the catalog                                              | yes   | yes                             | yes                   | yes                   | yes                   |
| Edit models, classes, sets, spec, functions and sizes, import | yes   | yes                             | no                    | no                    | no                    |
| Change to Final with change points, Back to Develop           | yes   | yes                             | no                    | no                    | no                    |
| Edit app versions and app support                             | yes   | yes                             | no                    | no                    | no                    |
| Approve proposals, decide differences, withdraw results       | yes   | yes                             | no                    | no                    | no                    |
| Edit server features and where they are on                    | yes   | yes                             | yes                   | no                    | no                    |
| Propose a set or an ID correction                             | yes   | yes                             | no                    | yes                   | no                    |
| Record the unit, results and server checks of a run           | yes   | lead of that project            | no                    | in own project        | no                    |
| Clear a result of a run while the plan is open                | yes   | lead of that project            | no                    | own results           | no                    |
| See the units of a plan with the reasons                      | yes   | who can read the plan           | who can read the plan | who can read the plan | who can read the plan |
| Decide which units to test, link an old run to a unit         | yes   | lead of that project            | no                    | no                    | no                    |
| Set the app version of a release                              | yes   | lead or manager of that project | no                    | no                    | no                    |
| Give the server team flag                                     | yes   | no                              | no                    | no                    | no                    |

The Server team column is an account with only that flag. Project roles add their own rights: a server team member who is also tester or lead of a project may do what that role may do.

**Evidence from another project.** One shared mapper, `catalog-evidence.mapper.ts`, applies this to every route that returns evidence: sets, results, differences, proposals, server checks, history, compare, unit choices and the saved unit decisions with their text copies.

| What                                                             | Members of the run's project, admins | Those who must decide, outside the project | Everybody else |
| ---------------------------------------------------------------- | ------------------------------------ | ------------------------------------------ | -------------- |
| Run code, evidence number, test date, class, result, app version | yes                                  | yes                                        | yes            |
| Market of a server check                                         | yes                                  | yes                                        | yes            |
| Indoor SW number and suite, on Choose units to test and Compare  | yes                                  | yes                                        | yes            |
| Proposer or tester, note, reason                                 | yes                                  | yes                                        | no             |
| Wi-Fi adapter and the rest of the run environment                | yes                                  | no                                         | no             |
| Project, plan, document number, defect key, link to the run      | yes                                  | no                                         | no             |

- Those who must decide are the leads and managers of other projects for sets, corrections and differences, and the server team for server checks only. On Choose units and Compare nobody decides about the run itself, so there they are "everybody else".
- The app version is shown to all, because a result or a server check cannot be judged without it. The evidence number is the id of the row, so two runs called RUN-11 can be told apart. For a run of another project it stands beside the run code on Compare, in result panels and in opened evidence; a row of Choose units shows it in the evidence that opens.
- **The four IDs of a unit are catalog data** and open to everybody. An earlier test in another project therefore shows the IDs of the set that the catalog has for it, with the normal comparison, never a lock. An ID that is not recorded reads Not recorded and is not compared (open point 20).
- Membership is checked with `run_project_id`, also after the run is deleted, never with the copied key. When the project itself is deleted, only admins see everything.
- The note fields say that approvers of other projects can read them.

How it is built:

- `catalogRights()` in `packages/shared/src/logic/catalog/rights.ts` returns `edit`, `editServerFeatures` and `propose` from the user flags and the project roles. The API and `MeDTO` (`apps/api/src/modules/auth/auth.service.ts`) both use it. System pages have no project, so the web reads these flags instead of `useProject().can()`.
- "Lead or manager" is a check for exactly the roles `lead` and `manager`. Only the query pattern is taken from `canRequest` in `apps/api/src/modules/stands/stands.service.ts`; that function checks tester and lead. `roleAtLeast()` must not be used: a manager ranks below a tester there.
- A new decorator `@CatalogPermission(...)` with a guard, next to `@ProjectPermission` in `apps/api/src/common/decorators/auth.decorators.ts`, so that the role also appears in the REST API page. Run and plan routes keep `@ProjectPermission`, with one new key `managePlanUnits` (lead).
- `isServerTeam` is set like `isTechnician`, but it only **adds** a right. It does not lock the person out of projects. It cannot be combined with `isTechnician`. Files: `common/types/auth.ts`, `common/users/user-refs.ts`, `modules/auth/session.service.ts`, `modules/auth/api-token.service.ts`, `modules/users/users.service.ts` (`assertRoles`), `packages/shared/src/schemas/admin.ts` and `dto.ts`, `apps/web/src/features/admin/user-forms.tsx` and `users-page.tsx`.
- Technician accounts stay limited to the test stands (`auth.guard.ts` already refuses them).
- **Naming a run.** `run_id` in a proposal, result or server check is accepted only when the caller has `execute` in the project of that run; otherwise 404, as if the run did not exist. A linked `defect_id` must belong to the project of the run and be readable by the caller. The evidence of a unit decision is found by the server, not sent as a free run id.
- **Creating the defect of a review.** `writeDefects` is developer, tester and lead, so a manager cannot create defects today. The review route itself creates the defect for an admin or for a lead or manager **of the run's project**; `writeDefects` does not change (open point 10). A lead or manager of another project records _Unit bug_ with a note, and a lead or tester of the project links the defect later.

## 6. API

New module `apps/api/src/modules/catalog/`, one controller and service per area. Every route is described in `modules/openapi/route-docs.ts`. All paths are under `/api/v1`.

| Area        | Routes                                                                                                                                                                                                                                                          | Right                      |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| Models      | `GET /catalog/models` (each row carries its attention counts: differs from spec, test again, differs from server, waiting, IDs missing, not in the last file), `GET /catalog/models/:id`                                                                        | read                       |
|             | `POST /catalog/models`, `PATCH` and `DELETE /catalog/models/:id`, `POST .../retire`, `.../restore`                                                                                                                                                              | edit                       |
| Sizes       | `GET /catalog/sizes`                                                                                                                                                                                                                                            | read                       |
|             | `POST /catalog/sizes`, `DELETE .../:id`, `POST .../:id/retire`, `.../restore`                                                                                                                                                                                   | edit                       |
| Classes     | `POST /catalog/models/:id/classes`, `PATCH` and `DELETE /catalog/classes/:id`, `POST .../retire`, `.../restore`                                                                                                                                                 | edit                       |
| Sets        | `GET /catalog/configurations`, `GET /catalog/configurations/:id` (classes, runs, results, change points)                                                                                                                                                        | read                       |
|             | `POST /catalog/classes/:id/configurations` (new set), `POST /catalog/configurations/:id/correct`, `DELETE /catalog/configurations/:id`, `POST .../retire`, `.../restore`                                                                                        | edit                       |
|             | `POST /catalog/configurations/:id/finalise` (change points or "nothing changed"), `PUT .../change-points` (later edit), `POST .../back-to-develop`                                                                                                              | edit                       |
| Proposals   | `GET /catalog/proposals?status=&mine=`                                                                                                                                                                                                                          | read                       |
|             | `POST /catalog/proposals`; `POST .../:id/withdraw` (own only)                                                                                                                                                                                                   | propose                    |
|             | `POST /catalog/proposals/:id/approve` (may change the kind, the four IDs, the label and the start date), `.../reject`                                                                                                                                           | edit                       |
| Functions   | `GET /catalog/functions`, `GET /catalog/function-matrix`                                                                                                                                                                                                        | read                       |
|             | `POST /catalog/functions`, `PATCH .../:id`, `DELETE .../:id`, `POST .../:id/retire`, `.../restore`, `.../merge` (a duplicate without results into another one), `PUT /catalog/models/:id/specs`, `POST /catalog/function-results/planned`                       | edit                       |
| Differences | `GET /catalog/differences` (from spec, from server)                                                                                                                                                                                                             | read                       |
|             | `POST /catalog/function-results/:id/review` (unit bug, spec wrong with the new value, test wrong), `POST .../:id/withdraw`, `POST /catalog/server-checks/:id/withdraw`                                                                                          | edit                       |
| App         | `GET /app-versions`, `GET /catalog/app-support`                                                                                                                                                                                                                 | read                       |
|             | `POST /app-versions`, `PATCH` and `DELETE .../:id`, `POST .../:id/retire`, `.../restore`, `PUT /catalog/app-support` (a list of models in one transaction: set, move, confirm after a release)                                                                  | edit                       |
| Server      | `GET /catalog/server-features`, `GET /catalog/server-support?market=&appVersionId=`                                                                                                                                                                             | read                       |
|             | `POST /catalog/server-features`, `PATCH` and `DELETE .../:id`, `POST .../:id/retire`, `.../restore`, `PUT /catalog/server-enablements` (a list of changes, each with class, feature, market and `on` + start version, `off` or `clear`; all in one transaction) | editServerFeatures         |
| Compare     | `GET /catalog/compare` (groups by indoor SW with earlier tests), `GET /catalog/compare/functions?classIds=`                                                                                                                                                     | read                       |
| Import      | `POST /catalog/imports/preview`, `POST /catalog/imports`                                                                                                                                                                                                        | edit                       |
|             | `GET /catalog/imports`, `GET /catalog/imports/:id`                                                                                                                                                                                                              | read                       |
| History     | `GET /catalog/history?modelId=&entityType=&entityId=`                                                                                                                                                                                                           | read                       |
| Run         | `POST .../plans/:planId/runs` (existing route) takes an optional `unit`; `GET` and `PUT /projects/:projectId/runs/:runId/configuration`, `PUT .../function-results`, `PUT .../server-checks` (a list; `clear` takes a result back)                              | project `read` / `execute` |
|             | `PUT` and `DELETE /projects/:projectId/runs/:runId/later-unit` (link an old run)                                                                                                                                                                                | `managePlanUnits`          |
| Plan        | `GET /projects/:projectId/plans/:planId/unit-choices?market=&idText=` (units with suggestion, reasons and evidence), `GET .../units` (saved decisions with Check again)                                                                                         | `read`                     |
|             | `PUT .../units` (one or several decisions), `DELETE .../units/:unitId`                                                                                                                                                                                          | `managePlanUnits`          |
| Release     | the existing release routes take `appVersionId`                                                                                                                                                                                                                 | `manageReleases`           |

- Catalog lists are loaded whole and filtered with shared logic; about 50 models and a few hundred classes do not need paging. `unit-choices` is worked out on the server, with its page size from the backend.
- `correct`, `finalise`, `change-points` and a spec change accept `dryRun=true`, which returns what would change and saves nothing. The dialogs show it as the effect.
- `PUT .../units` works out the suggestion again and adds the markets of the page filter to `unit_markets`. If it is not the one the lead saw, nothing is saved and the answer is 409 with the new one. A unit that stands in for another must be on the "to test" list.
- A run form with a unit is saved in one transaction: run, snapshot and, when needed, the proposal. If one part fails, nothing is saved.
- Two people editing the same record: the client sends `updatedAt`, and an older one gets 409. A proposal that no longer matches the current period of its class gets 409 on approval.
- Status lists and limits reach the web through `GET /options` (`OptionsDTO`). Markets, gens, sizes, functions, features and versions come from the data.

## 7. Excel import

### 7.1 What the workbook looks like (general structure only)

The real file never enters the repo and is not described cell by cell here. The importer must cope with:

- One sheet, two rows per model (App, then Remote), two header rows (merged group names above the function names).
- Identity columns: model code, one SW ID, one EEPROM ID, generation, built in / option, one market per model, new or current, remarks, remote-control code. **There is no size column.**
- Marks O, X, triangle and blank, sometimes with a trailing space; the text "Not found" in place of an ID; cells that hold a link instead of a mark. Links go to the manual link of the model and are never read as a unit function or a server feature.
- **The SW ID and the EEPROM ID are the indoor ones** of the reference class. Outdoor IDs are typed on the Classes tab or read in a run.

### 7.2 Behaviour

1. **Preview.** The file is read and compared; nothing is written. Columns are matched by header name, not position. The preview lists new models, changed cells, ID changes, missing models, unknown headers and warnings.
2. **Decide.** The preview compares three values: the file, the app, and what the **last file** said (`workbook_value`, `workbook_sw_id`, `workbook_eeprom_id`). If the file still says the same as the last file, the app value stays and nothing is asked. So a choice is made once, not on every import. Only when the workbook value itself changed, or was never imported, does this table apply:

   | Situation                                                              | Default in the preview                                                                                               |
   | ---------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
   | Model has no reference class yet                                       | Pick or type the size, or leave the IDs out. The first import has one such row per model, with fill for several rows |
   | The size typed for a model is not in the size list                     | Warning; the class and its IDs are skipped until someone presses Add size                                            |
   | The class has no IDs yet                                               | Fill in the IDs of the file; the others stay Not recorded                                                            |
   | The IDs make a set that is new to the catalog                          | Label Develop for a model that is New, otherwise Final; can be changed in the row                                    |
   | Workbook ID differs from a typed or run ID                             | No default; pick one: keep the app value, _new set from date_, or _correction_ of a wrong ID                         |
   | The ID came from the last file and the new file has another            | No default; pick _new set from date_ or _correction_                                                                 |
   | Blank cell where a value is known, or "Not found" where an ID is known | Keep the known value; the cell is listed                                                                             |
   | Spec was corrected in the app, and the new file has another new value  | Take the file value; the cell is listed with both                                                                    |
   | A spec change makes a tested function differ                           | Warning that names the class and the run; it goes to the review list after the import                                |
   | Market of the file is not in the list of the model                     | Add it; markets typed in TMT stay                                                                                    |
   | Model is Discontinued in the app, workbook says new or current         | Keep Discontinued                                                                                                    |
   | Unknown function header                                                | Add as new, or "same as" an existing function; the header is remembered                                              |
   | A new code and a missing code                                          | Two models, or "same model, new code"                                                                                |

   Only the ID columns that the file has are compared. The chosen option opens its effect: for _new set_ the start date and the outdoor IDs, which start as Not recorded and are shown beside the row but not carried over; for a _correction_ the reason and the affected runs and classes, and the outdoor IDs stay. Add size and "set to not known" are choices like the others: they can be undone and are saved by Confirm.

3. **Confirm.** The same file is sent again with the decisions and the fingerprint of the preview (file hash + newest `catalog_changes` id). If the catalog changed in between: 409, preview again. All writes are one transaction. The last workbook values are stored for every cell and ID, whatever was chosen.
4. **After.** A model missing from the file is only flagged ("not in the last file") until it appears again. Classes, sets, app support, Thai names and server features typed in TMT are never removed. App support and server features are never set by an import.

Code: reader in `packages/excel/src/import/catalog.ts`, reusing `workbook.ts`, `cell-text.ts` and `zip-guard.ts` of that folder; the comparison in `packages/shared/src/logic/catalog/import-diff.ts`; writing in `apps/api/src/modules/catalog/catalog-import.service.ts`. Tests use a generated workbook with made-up ACU-xx codes and the quirks above.

## 8. Runs

### 8.1 The unit tested

The run form and run page get **Unit tested**: choose the class, then the set (the current one first), or type the four IDs read from the unit. If the IDs match a set the class uses or used, the run is linked at once. If they do not, the tester says why:

| The tester picks                       | What happens                                                      |
| -------------------------------------- | ----------------------------------------------------------------- |
| The unit now has another SW/EEPROM set | Proposal of kind `new_configuration`, starting on the test date   |
| The record is wrong                    | Proposal of kind `id_correction` for the current set of the class |
| I mistyped                             | Back to the field; nothing is saved                               |

A class without IDs gets `new_configuration` without the question. Run, snapshot and proposal are saved in one transaction. The tester adds Develop or Final and a note. Testing goes on while the proposal waits.

- **The approver** sees the recorded and the read IDs side by side. "Edit before approving" can change the kind, the label, the date or an ID. All runs and results of the proposal then get the set; the four IDs as read stay. If the IDs already exist as a set, that set is used and keeps its label (3.6). A rejection needs a reason.
- **The label of a run** is Final only when the set is Final **and** the unit was Final in that test; otherwise it is Develop. For a known set the form fills in the label of the set. It asks instead when the test date is before the day the set became Final, or when the run already has results. A proposal that was read as Develop stays Develop on approval, also when the set became Final while it waited. So no late link can clear Test again.
- A second run with the same class and IDs joins the waiting proposal, whatever its kind; the unique index in 3.5 makes sure of it. The proposer can withdraw it while it waits; the run then asks for a new reading.
- Results typed while a proposal waits are kept but counted only after approval.

**States of the unit box.** With Environment closed, one line shows the class, the label and the state.

| State                | Shown                                                                            | Action                                   |
| -------------------- | -------------------------------------------------------------------------------- | ---------------------------------------- |
| Known set            | Class, four IDs, Develop or Final                                                | Change (open plan)                       |
| Not confirmed        | Class only, after a copy or a re-run; the earlier IDs are offered, not filled in | Confirm or type the IDs                  |
| Waiting for approval | IDs as read, who proposed, "results count after approval"                        | Withdraw (own)                           |
| Reading rejected     | IDs as read and the reason                                                       | Read again (open plan)                   |
| Corrected later      | "Recorded as EE-2261, corrected to EE-2216", who and when                        | None                                     |
| The set became Final | "This run started on Develop. To test again, make a re-run"                      | Re-run                                   |
| Linked later         | Class and the IDs that were typed, name and date                                 | Change or remove (lead)                  |
| Not recorded         | Old run or suite without an AC unit                                              | Record it (open plan), or link it (lead) |

- A later edit of the run changes the link and its results together, and only while the plan is open; a completed plan answers `PLAN_LOCKED`. A catalog correction moves the link but never the snapshot, the environment or the signed report.
- Because a completed plan refuses a new reading, completing a plan first warns about its waiting proposals, and the approver can correct the IDs while approving instead of rejecting.
- Copying a run (`duplicate` in `runs.service.ts`) and making a re-run (`run-changes.service.ts`) copy the class only (`source` copied), because the snapshot must be what was read this time.
- The unit is optional: suites that do not test an AC unit have none. Function results and server checks cannot be recorded without it.

### 8.2 Function and server results

Recorded on a page of their own, `/projects/:projectId/runs/:runId/functions`, because one run can hold 74 function results (37 functions, two paths) and the server features. The run page shows a closed row with the counts and the differences; it opens a read-only summary with a button to the page.

- The counts are named: "Test cases 20 / 32" apart from "Functions 20 of 74, server 0 of 4", with a line that the two are recorded separately.
- Each function and path has the three values, with "As the spec says" as the one press for the usual case. Functions marked Test again are listed first, with the older result beside them ("Before: Read only, RUN-5 on Develop").
- **Clear.** Pressing the chosen value again, or its clear button, makes the row empty before saving. After saving, testers can clear their own results while the plan is open. A clear is a soft withdrawal: the row stays in the history. In a completed plan only the review can withdraw a result.
- **Note.** One line per path. Required when the value differs from the spec, otherwise optional.
- Server checks need the app version, and the market when markets differ.

### 8.3 Old runs and choosing units

- **Link an old run.** The lead of the project or an admin can link a run that has no unit, also in a completed plan. They choose the class and type what was read in that test: the indoor SW number and Develop or Final are required, the other IDs optional. Nothing is filled in from today's record. When all four typed IDs match a set of that class, the run is linked to the set; otherwise only the typed IDs are kept. Linking never creates a set or a proposal. This is the one write that a completed plan allows; it goes to `run_configurations` and the activity log only, and the run, its report and its signatures do not change.
- **Decisions of a plan** use `lockEditablePlan`, so a completed plan answers `PLAN_LOCKED`. The list is not part of the controlled form, so signatures are not marked as changed. Each decision also writes the project activity log. "Put back" turns Leave out into Test it; "Keep left out" after Check again saves a new decision (4.5). When several units are ticked, one typed reason is saved with each of them, and each keeps its own suggestion and evidence (open point 19). Only when all of them read Can be left out does the lead not have to type: each unit then gets its own filled-in reason.
- **Not decided.** The list on the plan page also counts the units that are sold in the markets of the plan (`unit_markets`) and have no decision, names them and links to Choose units to test. Without a market in the plan there is no such count and no warning, because every class of the catalog would be in it. Completing a plan with a "Check again" or with such units gives a warning, not a stop.
- After an ID correction a unit keeps its place in the list, points to the corrected set and shows "IDs corrected" with the date.

### 8.4 Environment and reports

Reports of controlled forms do not change. `TestRun.environment` stays the source for them and for Device under test. When the suite has empty labels for unit model or SW/EEPROM, linking the unit during the test fills them; typed text is never overwritten, a difference is shown as a warning. Linking an old run later fills nothing. Renaming in the device library (`dimensions.service.ts`) does not touch the link or the snapshot.

## 9. Web

### 9.1 Menu and pages

Routes sit outside projects, like `/stands` (helpers in `apps/web/src/lib/routes.ts`). The menu gets a "Products" section in `apps/web/src/components/layout/nav-config.ts` with five entries: AC models, Function support, App support plan, Compare SW/EEPROM, Model data approvals.

- Catalog pages keep the **last opened project** in the switcher, menu and search. It is remembered per browser and used only while the person is still a member.
- An account without a project gets Products first, no project search, and AC models as its start page.
- Inside a project, Products stands after Library, so that daily work stays in view; without a project it is first. Menu items get an optional count and sections an optional tag ("All projects").
- The count on Model data approvals (waiting proposals + differences to review) is shown only to people who can decide. It is repeated as a quick view on AC models.

| Route                                   | Content                                                                                                                                                             | Mockup v4.1  |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| `/catalog`                              | AC models: summary strip that filters, quick views Needs attention and IDs missing, Add model, Import                                                               | 1, 1b        |
| `/catalog/[modelId]?tab=functions`      | Declared spec, results, Test again, decision panel, Set as planned                                                                                                  | 2, 15        |
| `/catalog/[modelId]?tab=classes`        | Classes and sets, correct or propose, Change to Final                                                                                                               | 3, 3b, 3c    |
| `/catalog/[modelId]?tab=app`            | Status and app plan: market status and app support                                                                                                                  | 5            |
| `/catalog/[modelId]?tab=server`         | Server features and the edit panel                                                                                                                                  | 6, 6b        |
| `/catalog/[modelId]?tab=history`        | History of the model                                                                                                                                                | 12           |
| `/catalog/functions`                    | Function support: matrix, cell panel, filters, Manage server features                                                                                               | 7, 7b, 7c    |
| `/catalog/app-support`                  | App support plan, the day a version is released; App versions opens the version list                                                                                | 4, 4b        |
| `/catalog/compare`                      | Groups by SW number, Compare functions                                                                                                                              | 8, 8b        |
| `/catalog/approvals`                    | Model data approvals; My proposals for testers                                                                                                                      | 9, 9b        |
| `/catalog/import`, `/catalog/imports`   | Steps Upload, Check, Done; past imports                                                                                                                             | 11, 11b, 11c |
| Dialog Manage lists                     | Functions, sizes and server features: names, retire, restore, history. Opens from AC models; server features also from Function support and the Server features tab | 14, 14b      |
| Run page (existing)                     | Unit tested and the row of results                                                                                                                                  | 10, 10b, 10c |
| `/projects/[id]/runs/[runId]/functions` | Function and server results                                                                                                                                         | 13, 13b      |
| `/projects/[id]/plans/[planId]/units`   | Choose units to test                                                                                                                                                | 16, 16b, 16d |
| Test plan page (existing)               | The saved list of units                                                                                                                                             | 16c          |

Picture 3c holds the Add class dialogs, the empty lists and Propose a correction; 10c the opened set picker; 11c the Upload step and the Done page; 13b functions to test again; 14b the Functions tab with a merge; 16d the SW/EEPROM filter, several units ticked, and lines 1, 2 and 10 of the design's table.

**Not drawn, needs a picture at the start of its round:** the correction dialog when several classes share the wrong record (round 2) and the App versions list (round 5). Described here in words, built with existing patterns: past imports; Edit before approving; the Server team switch in user administration; the Classes (sizes) tab of Manage lists, which works like the Functions tab without groups and merge; the second step of a merge, which checks the spec values that differ; and on Choose units to test lines 8 (outdoor SW differs) and 9 (server feature differs) of the design's table, which look like the other reasons, and the message when the suggestion changed before saving (9.3).

**Several models at once.** For the first filling, App support plan and Function support get tick boxes and the selection bar of picture 16d: set the app support, or one server feature, for all ticked models. The API already takes lists. The effect is shown before saving.

### 9.2 Filters, tables and the matrix

- **Filters.** The shared `FilterBar` and `QuickViews` inside the card, as on every other list, with the filters in the URL. AC models, Function support and Choose units to test all have:
  - **Market**, one or several. A model fits when it is sold in one of them. On Function support the server columns then show those markets.
  - **SW/EEPROM**, typed or picked. It searches the current indoor and outdoor SW and EEPROM IDs. Each row then says which classes match and where the ID sits ("Class 25, 35, SW indoor"). A removable chip shows the filter, and a line says how many classes have no IDs recorded and so cannot be found. The plain search box looks at model codes (with or without `**`), the codes of the classes in use (`ACU25X`, what the label of a unit says) and remarks (changed 2026-12-22). With this filter on, the quick view counts are those of the matching classes.
  - AC models also: market status, gen, app support, function + path, server feature, retired. Function support also: function search, app version, differences from the server.
- **Columns.** From 1280 px every page works without scrolling the page itself. A wide table scrolls in its own card, with the first column fixed (`ScrollEdges`). Below 1024 px two columns become one.

  | Table             | Rule                                                                                                                                        |
  | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
  | AC models         | Order: model with its markets under the code, needs attention, market status, app support, classes and IDs, server features as a count, gen |
  | Classes tab       | The source wraps; the label stands under the period                                                                                         |
  | History           | The label stands under the IDs; the reason has at least 180 px                                                                              |
  | Function support  | One table: header row and model column fixed, two named column groups (functions of the unit, from the server), the key in one line above   |
  | Compare functions | Function names fixed; more units scroll sideways                                                                                            |

- **Matrix cell.** Each cell has its full meaning as hidden text (model, function, path, state, class count).
  - The matrix is one Tab stop; the arrow keys move between cells. Hover or focus shows a short text.
  - A press or Enter opens a panel that stays open: result per class, run codes with links where allowed, the older results, and a link to that function on the model page. Esc closes it and the focus returns to the cell.
  - A server cell opens the edit panel of 4.3, read only for people who cannot edit.
  - In the test result view, a cell that is Not verified keeps the spec beside it.

### 9.3 Rules for every catalog page

- **Rights.** An action the person may not use is not shown. The status stays in words ("Waiting for a lead or manager"). No locks and no banner for viewers.
- **Names.** Functions and server features have an English name and an optional Thai one. The Thai app shows the English name with the Thai one beside it where there is room; without a Thai name only the English one. One shared component does this everywhere and marks the English name as English. There are no short names and no icon per feature; all server features share one icon.
- **IDs** always say which one is indoor and which outdoor.
- **Unsaved work.** The results page, the server panel and the import choices keep a draft in the browser per user and record, and show "3 changes not saved" in a bar that stays in view. Leaving the page asks first; this is new in TMT, a run today only keeps the draft. The import keeps its choices but must ask for the file again. Its links open in a new tab.
- **Answers to problems**

  | Situation                                  | What the person sees                                                                       |
  | ------------------------------------------ | ------------------------------------------------------------------------------------------ |
  | Someone else saved first (409)             | Who changed it and when; the typed values stay; "Show the new value" or "Apply mine again" |
  | The catalog changed during an import (409) | "Check again" builds the preview anew; choices that still fit are kept                     |
  | The suggestion for a unit changed (409)    | Nothing is saved; the new suggestion and its reasons, and the decision to make again       |
  | A proposal is out of date (409)            | What the class uses now; approve again after a look, or reject                             |
  | Save failed                                | `ErrorAlert` above the button; the values stay                                             |
  | Nothing found, nothing yet                 | `EmptyState`: Clear filters, or the first action for people who may do it                  |
  | Record is in use (409)                     | How many models, runs or releases use it, and Retire instead                               |

- **Names for controls and messages.** Every icon button, and every button that repeats in a list, names its object: "Move ACU\*\*X", "Eco via app: result", "From EE-2261 to EE-2216". One polite status region per page announces counts, the ID match and new differences; the focus stays where it is.
- **Links and rows.** A model code is a link to its page. A row that opens has a chevron and its name as one button on the left. Every target is at least 24 px. Fields have a visible label; a placeholder is only an example.
- **Look.** Existing components and tokens decide sizes, frames, colours and contrast; the mockup decides content and order. Status chips are `StatusPill` with the catalog tones added to `lib/status.ts`. `UnderlineTabs` gets a warning count and sideways scrolling. The separate change of checkbox outlines for the whole app does not block this work.
- **Words.** Not recorded = ยังไม่มีข้อมูล; differences are "to review" (รอตรวจ), proposals "waiting for approval" (รออนุมัติ).
- Every page ships with its ⓘ help and Thai texts; the coverage tests require them.

### 9.4 Code

- New: `apps/web/src/features/catalog/` (one page component per route, pure `*-model.ts` files with tests) and services `catalog.ts`, `catalog-imports.ts`, `app-versions.ts`, `plan-units.ts` with keys in `keys.ts`.
- Reused: `FilterBar`, `QuickViews`, `SortableHead`, `UnderlineTabs`, `StatusPill`, `MonoId`, `ScrollEdges`, `RowMenu`, `EmptyState`, `ErrorAlert`, and the step layout of `features/import` (its case-specific parts are not shared). The matrix is a plain `<table>`, an allowed exception in `docs/conventions.md`.
- Changed: `features/plans/new-run-form.tsx`, `features/runs/new-run-dialog.tsx`, `features/runs/run-header.tsx` (Unit tested, visible also while Environment is closed), `features/plans/plan-detail-page.tsx` (list of units), and the release form (app version).
- The list of units is not the Device under test table: that table follows the runs until someone edits it, and it is part of the printed plan.

## 10. Migration

- One migration per round. The existing tables get only the three nullable or defaulted columns of 3.5; no existing row changes. Constraints that Prisma cannot express (checks, partial unique indexes, the exclusion constraint) are written in SQL, like the check on `devices`.
- New notification kinds (`catalog_proposal`, `catalog_proposal_decided`) go in their own migration before they are used. Lead and manager of the run's project are notified of a proposal; the proposer is notified of the decision. A proposal without a run only shows on the approvals page.
- **Old free-text environments are not converted.** Labels differ in spelling (`SW ID`, `EPPROM ID`, `SW OD` ...; see `packages/excel/src/import/synonyms.ts`) and nobody can check them now. Old runs keep their text and show "SW/EEPROM not recorded". In an open plan the form offers the values it recognises and a person confirms. In a completed plan only the later link of 8.3 is possible.
- The per-project device library, `devices.model`, `stands.current_model` and QR stickers do not change.
- Deploy with `pnpm db:deploy`. New tables must be added to `packages/database/src/tables.ts`; each round adds its migration to the list in the root `CLAUDE.md`.

## 11. Edge cases

| Case                                                             | Rule                                                                                                                                                                          |
| ---------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A code fits two models (ACU\*\*X and ACU1\*\*X both fit ACU125X) | `**` stands for digits only. An existing class code wins; otherwise no match and the person chooses                                                                           |
| Two classes share a set, one record is wrong                     | Only the ticked class and runs move; the other keeps the record                                                                                                               |
| A correction gives IDs that already exist                        | The existing set is used; no duplicate                                                                                                                                        |
| A new set starts before a date already recorded                  | Typed or imported: refused; the message names the period to change. An approval of a unit read in that time saves it as a closed, earlier period (round 7 contract, point 16) |
| Two changes for one class on the same day                        | The second replaces the first in that period; both are in the history                                                                                                         |
| Two runs on one set disagree                                     | The newest by test date counts; both are listed. A wrong one can be withdrawn with a reason                                                                                   |
| Two models use a set that becomes Final                          | One step for both; each model needs its own new result for a function marked Test again                                                                                       |
| A change point adds a mode the spec calls Not supported          | The function is Test again; the spec is edited separately, otherwise the new result differs from it                                                                           |
| A class gets other IDs while its old set is Final                | The new set starts as Not verified; the old results stay with the old set                                                                                                     |
| Adapter firmware changes between two runs                        | Shown on the run; the set, its periods and its results do not change                                                                                                          |
| Run or project deleted                                           | The result stays with the copied run code, marked "run deleted". The snapshot goes with the run. A unit left out because of it shows Check again                              |
| Run has no test date                                             | The day the result was recorded is used                                                                                                                                       |
| Spec corrected or changed by import after a test                 | Status is worked out again; no result changes. The preview names tested functions that will now differ                                                                        |
| Discontinued or retired model                                    | Discontinued: still offered, with its status. Retired: not offered; old runs and decisions unaffected                                                                         |
| App version renamed or its order changes                         | Models and releases point at the version, not at text. The change is in the history                                                                                           |
| Server team needs an app version that is not in the list         | A lead, manager or admin adds it; the server team cannot                                                                                                                      |
| IDs marked as corrected are later read for real                  | They can be proposed again; approval clears the mark                                                                                                                          |
| Feature on for one market, off for all others                    | The market row wins. Without a chosen market the screen names the markets                                                                                                     |
| New class added after a feature was set for all classes          | The new class is Not recorded, not Off, so the model shows Some classes until someone sets it                                                                                 |
| Reviewer is not in the run's project                             | May record Unit bug with a note; the defect is linked later by a lead or tester of that project                                                                               |
| Proposal rejected after its plan was completed                   | The run cannot be read again (`PLAN_LOCKED`). Completing warns first; the approver can correct the IDs while approving                                                        |
| Two runs have the same code                                      | Each row keeps plan document number and project key; people outside see different evidence numbers                                                                            |
| The app version of a release changes after a decision            | The suggestion is worked out for the new version; an open plan may show Check again                                                                                           |
| A plan has no release                                            | Units can be decided, but never read Can be left out                                                                                                                          |
| The unit that stands in is put to Leave out, removed or fails    | The units it stood in for show Check again                                                                                                                                    |
| A completed plan is reopened                                     | Its decisions can be changed again and Check again is worked out                                                                                                              |
| The last lead or manager role of a person is removed             | Catalog edit right ends at the next request; the history keeps the name                                                                                                       |

## 12. Acceptance criteria

Sets, corrections and proposals

1. The unique constraint refuses a second set with the same four IDs, also when some are not recorded. The database refuses overlapping periods, two waiting proposals for the same class and IDs, two planned rows for the same function and the same server check twice.
2. Recording another set for ACU35X from a date closes the old period on that date; both are listed, ACU25X is unchanged, and the functions of the new set read Not verified. No change points are asked.
3. A run with IDs that differ from the record asks why. "Another set" and "record is wrong" create one waiting proposal of the matching kind; "I mistyped" creates nothing. The class keeps its current set until approval. The same tester gets 403 on approve; an approver can change the kind.
4. After the correction EE-2261 to EE-2216 on ACU50X, a run in a completed plan still shows EE-2261 as recorded, links to the corrected set and shows who corrected it. Its `test_runs` row and Excel report are unchanged. A lead's own correction works without a second person but not without a reason.
5. A correction for ACK35D only does not change another class on the same set.
6. A re-run and a copied run have the class but no confirmed IDs until the tester confirms them.
7. Two runs that differ only in adapter firmware are linked to the same set; no period closes.

Results

8. Every cell of the table in 4.1 has a test. Seen Read/Write against spec Read only is Differs from spec; seen Read only against Read/Write too. "As the spec says" stores the seen value, and correcting the spec later changes the status, not the result.
9. A difference shows the run code and is in the review list; the spec in the database is unchanged. _Test was wrong_ withdraws the result and the older one counts again. _Spec is wrong_ asks for the new value and lists the classes that will differ.
10. A tester can clear an own saved result while the plan is open, gets 409 after it is completed, and can then record the function again. The history shows both.
11. The same set with different seen values in ACU\*\*X and ACK\*\*D shows an information line on both and keeps both results.
12. A manager of the run's project can choose Unit bug and gets a defect; the same manager still gets 403 on the normal create-defect route.

Develop to Final

13. ACU35X goes from Develop to Final with the same four IDs, change point "Eco: read only, now Read/Write" = Test again, and "Indoor fan speed" = No new test. Eco reads Test again with the Develop result beside it; every other tested function keeps its result, labelled as carried over with its run and Develop, and is in the final count. No period closes.
14. The change is refused without a change point or "Nothing changed", without a reason, and for Test again without a function. If saving fails, the set is still Develop. A tester gets 403.
15. A result typed late in the Develop run does not clear Test again, nor does a proposal read as Develop that is approved after the set became Final. A result of a re-run confirmed as Final does. With two models on the set, it clears only for the tested model.
16. An open difference on a function marked Test again leaves the review count. One that is not marked stays there after the change.
17. Editing a decision or Back to Develop needs a reason and is in the history with before and after. After Back to Develop the runs still show Final as read, their results count as Develop, and the next change asks again.
18. Approving a proposal that says Final on an existing Develop set does not change the label of the set.

App and server

19. A model can be Current and Planned for 1.1.8 at once. Moving it to 1.2.0 without a reason is refused; with a reason the history shows who, when, from, to and why. When 1.1.8 is released, nothing becomes Supported until someone confirms it.
20. A feature on from 1.1.8 reads Off for app version 1.1.7 and On for 1.1.8. With two of three classes on, the model reads Some classes. A class without a record reads Not recorded, and Clear brings it back to that. A save with several changes is stored completely or not at all.
21. "Does not work in RUN-12" against On shows "Test differs from server" and leaves the server value as it was.
22. A server team account can edit server features and gets 403 on models, sets, spec, app versions, import and approvals. Deleting a used feature gives 409; retiring and restoring work.

Rights and masking

23. A lead and a manager of any one project can edit; a developer, tester and viewer cannot; a technician gets 403 on every catalog route.
24. On every route that returns evidence, a tester outside the project gets the run code, evidence number, date, class, result and app version, for a server check also the market, and on Choose units and Compare also the indoor SW number and the suite; a lead outside also gets proposer and note; the server team gets those two for server checks only. None of them gets project, plan, document number, link, run environment with the Wi-Fi adapter, or defect key. Two runs called RUN-11 in different plans stay two separate results, also after both runs are deleted. A `run_id` of a project where the caller is not a tester gives 404.

Import, lists and pages

25. Import preview writes nothing. A blank cell over a known value changes nothing unless ticked. Importing the same file twice gives no changes and no questions the second time, also when the person kept the typed ID or chose "same as" the first time. The file's IDs are stored as indoor.
26. A model missing from a file is flagged and keeps all its data; the flag clears when it returns.
27. The markets TH and VN together list models of either one, and the server columns show those two markets. An ID in the SW/EEPROM filter lists the models that use it with the classes and the place of the ID, and the line counts the classes without IDs.
28. Compare groups by indoor SW, also when the outdoor or EEPROM IDs differ, shows run and app version of earlier tests and gives no suggestion. Compare functions finds the same differences as the suggestion does.
29. A used model, class, set, function or version cannot be deleted; a version used by a release is used.
30. No page shows a status by colour or O/X/triangle alone. The matrix can be read and opened with the keyboard only.
31. Every page is compared with its approved mockup by screenshot, in English and Thai, and at 1280 px.

Choosing units

32. All acceptance lines in section 10 of the design, and one unit test per line of its table.
33. An old run in a completed plan can be linked by the lead only with the indoor SW number; it then counts as an earlier test. Its report, signatures and `test_runs` row do not change, and no set or proposal is created. A tester gets 403.
34. Leaving out a unit that is not "Can be left out" without a reason is refused. A completed plan refuses every decision. When the evidence run gets an NG or is deleted, an open plan shows Check again and the decision stays; a new reason that does not make the suggestion worse shows nothing. Keep left out without a typed reason is refused; with one, the mark is gone until the suggestion gets worse again.
35. If the suggestion changed since the lead opened the page, nothing is saved and the new one is shown.

Tests: pure rules in `packages/shared`, the reader in `packages/excel`, services as unit tests, and one e2e file per area with each allowed and refused role (like `apps/api/test/manager-role.e2e-spec.ts`).

## 13. Build order

Sizes compare rounds with each other: S = one screen or rule, no new table; M = one area with tables, API and screens; L = several areas that must land together. Each round ends with tests, screenshots beside the mockup and something the team can use.

| Round | Content                                                                                                                                                                    | Usable result                                                               | Size | Needs   |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ---- | ------- |
| 0     | Owner approves mockups v4.1 (TH and EN) and answers the open points before the round they name                                                                             |                                                                             | S    |         |
| 1     | Rights, guard, `MeDTO` flags, `catalog_changes`, models, sizes and classes: list with market filter, model page, add, edit, retire, history, menu and project shell        | One shared model list with market status                                    | M    | 0       |
| 2     | Sets, periods, label at first recording, new set, correction by lead or manager, SW/EEPROM filter on AC models                                                             | SW/EEPROM per class with history                                            | M    | 1       |
| 3     | Functions with Thai names and Manage lists, declared spec, Excel import with preview, import history, Function support (declared) with both filters and the cell panel     | The workbook content searchable in TMT                                      | L    | 2       |
| 4     | Compare SW/EEPROM and Compare functions (spec); Change to Final with change points                                                                                         | Which units share a number and how they differ; no Final without a decision | M    | 3       |
| 5     | App version list, app support per model with moves and history, App support plan, the day of a release, app version on a release                                           | App plan per version                                                        | M    | 1       |
| 6     | Server features, markets, versions, roll-up, edit panel (the flag came in round 1)                                                                                         | Server team keeps its own data                                              | M    | 1, 5    |
| 7     | Unit tested on runs with snapshot, reason of a different ID, proposals, approvals page, notifications, correction with runs; earlier tests on Compare                      | Every new run names its exact SW/EEPROM set                                 | L    | 4, 5    |
| 8     | Results, Confirmed and Differs, decision panel, clear and withdraw, carried-over results and Test again, server checks, tested view in the matrix and in Compare functions | Proof per set, differences handled                                          | L    | 4, 6, 7 |
| 9     | Choose units to test, link old runs, saved decisions, Check again                                                                                                          | The lead sees what can be left out, with a kept reason                      | L    | 8       |

Rounds 5 and 6 can move up if the owner wants them first; the server columns of the matrix then come with round 3. Change points are recorded from round 4 on; their effect on results shows in round 8. Choosing units cannot come earlier: the suggestion needs the app versions, server values, run links, results and change points of rounds 4 to 8.

**Status 2026-12-28:** rounds 0 to 7 are done (round 7: final gate green, counts in `docs/CHECKPOINT.md`; approved follow-up built 2026-12-29: an earlier reading approved late is recorded as a closed earlier set, point 16 of the round 7 contract; round 6 meets its limit of 200 ms with the first rows, not with the whole list of 300 AC models; the manuals still need Server features and the round 7 pages). Next: the contract of round 8.

With each round: update `docs/architecture.md` (module table, data model), the manuals and `PENDING.md`.

## 14. Out of scope

- Links from requirements or test cases to a function; results are typed on the results page, not worked out from cases.
- Leaving units out automatically, a unit list for a whole release, or choosing test cases per unit.
- New project roles.
- More than one unit per run.
- Server features keyed by SW/EEPROM set (the table allows adding it later).
- A catalog of Wi-Fi adapters and their firmware.
- Reading the server, or a device, automatically.
- Export of the model list. Nobody asked for it; it can be added later.
- Changing or replacing the device library, devices or stands.
- Spec documents with versions (PENDING A28): separate work after this, drafts in `docs/mockups/drafts/spec-library/`.

## 15. Open points for the owner

Each has a default; work continues with it unless the owner says otherwise.

**Decided by the owner on 2026-12-22: points 16 to 20, all as the default says.** Points 1 to 15 keep their defaults.

| #   | Question                                                                                                                                                                                | Default                                                                                                                                                                                                                             | Before round |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ |
| 1   | When a class gets another SW/EEPROM set, may results of the old set be used again?                                                                                                      | No. The new set starts as not tested                                                                                                                                                                                                | 8            |
| 2   | Can a Develop and a Final set be current at the same time for one class?                                                                                                                | No, one at a time                                                                                                                                                                                                                   | 2            |
| 3   | Does a change point touch App and Remote alike?                                                                                                                                         | Both are ticked; the person can untick one                                                                                                                                                                                          | 4            |
| 4   | Does every class have all four IDs?                                                                                                                                                     | Yes. A missing one reads Not recorded. If some never have one, a "does not exist" value is added                                                                                                                                    | 2            |
| 5   | An earlier test was made on a set that is **still** Develop. Does that change the suggestion when choosing units? And an old Develop run that was linked later with only its SW number? | Still Develop: no, as in the approved table; the label is shown as a notice. Linked later without a set: Please consider, because nobody can check its change points                                                                | 9            |
| 6   | What does the state Planned of a function mean?                                                                                                                                         | It comes in a later version of the unit; set by a lead or manager with a note                                                                                                                                                       | 8            |
| 7   | Must a run name its unit before the plan can be completed?                                                                                                                              | No, only a warning                                                                                                                                                                                                                  | 7            |
| 8   | May technicians read the catalog? They install units on stands                                                                                                                          | No, stands only as today                                                                                                                                                                                                            | 1            |
| 9   | The GPS Interlock column of the workbook holds manual links, but it is also a server feature                                                                                            | Links go to the manual link; the server team sets on or off                                                                                                                                                                         | 3            |
| 10  | A manager cannot create defects today. May a manager do it from "Unit bug"?                                                                                                             | Yes, only there and only in own projects                                                                                                                                                                                            | 8            |
| 11  | May testers also propose corrections of other data than IDs, for example the spec?                                                                                                      | No. A wrong spec shows up as Differs from spec                                                                                                                                                                                      | 7            |
| 12  | What may developers do?                                                                                                                                                                 | Read only                                                                                                                                                                                                                           | 1            |
| 13  | Who gets a notice when a proposal waits?                                                                                                                                                | Lead and manager of the project of the run, and the count in the menu                                                                                                                                                               | 7            |
| 14  | Can one model be sold in several markets?                                                                                                                                               | Yes, a list per model; the workbook adds its one market                                                                                                                                                                             | 1            |
| 15  | Is a reference number such as FAM-07 useful beside the model code?                                                                                                                      | Yes, given by the system. If not, it is removed from the screens                                                                                                                                                                    | 1            |
| 16  | What may a tester, developer or viewer of another project see of a run?                                                                                                                 | Run code, evidence number, date, class, result and app version; for a server check also the market; when choosing units and on Compare also SW number and suite. The approved design names the app version only for those two pages | 7            |
| 17  | Does a test plan remember the markets that were chosen on Choose units to test? The count "not decided" needs it                                                                        | Yes, every market that was in the filter when a decision was saved, so VN first and TW later counts both; completing with undecided units is only a warning                                                                         | 9            |
| 18  | "Keep left out" after Check again: is it a new decision with a typed reason? The approved design does not name this button                                                              | Yes. If not, only Put back stays                                                                                                                                                                                                    | 9            |
| 19  | Several units ticked: one reason for all, or a reason per unit?                                                                                                                         | One, saved with each unit                                                                                                                                                                                                           | 9            |
| 20  | An earlier test in another project: may the EEPROM of its unit be shown and compared? Section 6 of the design lists only the SW number                                                  | Yes, the IDs of a unit are catalog data that everybody can read                                                                                                                                                                     | 9            |
