# Product catalog, round 3: functions, declared spec, Excel import

Contract for round 3 of `2026-12-21-model-catalog.md` (sections 2, 3.1, 3.2, 4.1, 5, 6, 7, 9, 12.23-31, 13). Where
this file is more exact, it wins. Pictures: `docs/mockups/approved-queue/product-catalog-v4.1/` 2, 7, 7b, 7c, 11,
11b, 11c, 14, 14b. Built on rounds 1 and 2; their rules for rights, locking, history and 409 stay.

The round ships in two pushed slices: **3a** (functions, spec, Function support, Manage lists) and **3b** (reference
class and Excel import). **Both are done (2026-12-22).**

## Not in round 3 (do not show empty places for it)

- Test results: no Spec / Test result switch, no result columns, To review, Test again, decision panel, Set as
  planned, class and set picker on the Functions tab (round 8).
- Server columns, Manage server features, the Server features tab (round 6).
- App status, Needs attention, the summary strip, Compare links (rounds 4 and 5).
- "Will differ" warnings and affected runs in the import (no results exist yet).

## 3a. Functions and declared spec

### Data (migration `20261224000000_catalog_functions`)

- `catalog_functions`: `group_name`, `group_order`, `name` (English), `name_th` (optional), `sort_order`,
  `retired_at`, audit columns. Unique on (`group_name`, `name`) compared without case (a `name_key` column as for
  codes).
- `catalog_function_headers`: `header_key` (primary key: group and name as a workbook writes them, normalised),
  `function_id` (null = ignore this column; `Cascade`), check nothing else. Written by the import and by merge.
- `catalog_specs`: `model_id` (`Cascade`), `control_path` (`app`, `remote`), `function_id` (`Restrict`), `value`
  (`read_write`, `read_only`, `not_supported`, `unknown`), `workbook_value` (null = never in a file), `source`
  (`workbook`, `manual`), audit columns. Unique (`model_id`, `control_path`, `function_id`). No row means the same
  as `unknown`: "Spec not known".
- Enums: `catalog_entity_type` gets `function` and `spec`; `catalog_action` gets `merged`. Added values are not
  used in the same migration.
- New tables go into `packages/database/src/tables.ts`; seed made-up functions (3 groups) and specs for the seeded
  models; add the migration to the list in the root `CLAUDE.md`.

### Rules

- Lengths: name and Thai name at most 80, group name at most 60 (in `CATALOG_LIMITS`, sent by `/options`).
  Names are trimmed, inner white space made one space.
- Lists of spec values and control paths come from `/options`; their words and tones live in the web. EN: Read/Write,
  Read only, Not supported, Spec not known. TH: อ่านและสั่งได้, อ่านได้อย่างเดียว, ไม่รองรับ, ยังไม่ทราบตามสเปค.
- A retired function leaves every page and pick list; its values and history stay and come back with Restore.
- **Delete** only a function with no spec value and no header (422/409 "in use", Retire instead).
- **Merge** (duplicate into target): the duplicate's spec values move to the target. Where both have a known value
  and they differ, the caller must choose per model and path, else 422 with the list. A known value beats unknown.
  The duplicate's headers, and its own group and name, become headers of the target; the duplicate is removed; one
  history row names both, and one spec row per changed model keeps the old values, also those not chosen.
- **Spec edit:** each change carries the value the person saw; if the stored one differs, 409 `CATALOG_CHANGED` and
  nothing is saved. No reason is asked. A value that does not change is not written. One history row per save, with
  every changed cell in `before`/`after`.
- Order: functions move up and down inside their group; a new function goes to the end of its group, a new group to
  the end. Groups do not move in this round.

### API

| Route                                                                                                                                      | Right |
| ------------------------------------------------------------------------------------------------------------------------------------------ | ----- |
| `GET /catalog/functions` (all, retired too, with the number of models that have a known value)                                             | read  |
| `POST /catalog/functions`, `PATCH /catalog/functions/:id` (names, `move: up/down`), `DELETE`, `POST .../retire`, `.../restore`             | edit  |
| `GET /catalog/functions/:id/merge-preview?from=` and `POST /catalog/functions/:id/merge` (`fromId`, `choices`)                             | edit  |
| `GET /catalog/models/:id/specs`                                                                                                            | read  |
| `PUT /catalog/models/:id/specs` (`changes: [{functionId, controlPath, value, seen}]`)                                                      | edit  |
| `GET /catalog/function-matrix` (functions, and every model in use with code, markets, classes with their current set, and its spec values) | read  |

Every route gets its entry in `route-docs.ts`; technicians get 403; writes take the catalog lock that the other
catalog writes take.

### Web

- **Model page:** a new first tab **Functions**, which becomes the default of `/catalog/[modelId]`; classes is
  `?tab=classes`. Links and tests change together. One table: group rows that open and close (all open at first),
  Function, Spec via app, Spec via remote. Search box. Editors get **Edit spec**: the cells become selects, a bar
  says how many changes are not saved, Save and Cancel; a draft stays in the browser per user and model, and leaving
  asks first. History of the model shows spec changes ("Eco via app: Read/Write to Read only").
- **Function support** (`/catalog/functions`, menu entry under Products): a plain `<table>`; header row and model
  column fixed; filters in the URL: model search, Market (several), SW/EEPROM (as on AC models, with the line about
  classes without IDs and a "Where it was found" column), Function group (all by default), function search, Via app /
  Via remote; key under the table in words. Cells show icon and word, never colour alone. The matrix is one Tab stop;
  arrow keys move; Enter or a press opens a panel (model, function, both paths in words, link to the model page);
  Esc closes and the focus returns to the cell.
- **Manage lists** gets the tab **Functions**: the list by group with English name, Thai name, "spec in N models",
  move up and down, Edit, Merge (two steps: choose the duplicate, then check differing values), Retire, Restore,
  Delete, and the add form (English name, Thai name, group: pick one or a new one), with the history of the list.
- One component shows a function name (English, `lang="en"`, with the Thai one beside it in the Thai app).
- Every page and dialog has its help text and Thai strings.

## 3b. Reference class and Excel import

### Data (migration `20261225000000_catalog_imports`)

- `catalog_classes.is_reference` (default false), partial unique `model_id` where true. `catalog_models` gets
  `fitment` (`built_in`, `option`, `unknown`, default unknown), `remote_code`, `manual_url`, `workbook_sw_id`,
  `workbook_eeprom_id` (null = no file said one), `missing_since_import_id` (`SetNull`).
- `catalog_imports`: `file_name`, `sha256`, `sheet`, `stats`, `decisions`, `diff` (JSON), who, when. The file is not
  kept. `catalog_changes` gets `import_id` (`SetNull`); `catalog_class_configurations` gets `import_id`;
  `catalog_change_source` and the period source get `workbook`.

### Reference class

- The class the workbook IDs belong to; it must belong to that model. Set on the Classes tab (badge "Reference",
  menu "Use as reference class") or chosen in the import. Moving or clearing it clears the model's workbook IDs, so
  the next file is compared anew. Deleting the class clears it; a retired class keeps it and is skipped with a
  warning.

### Reader (`packages/excel/src/import/catalog.ts`, pure; structure from plan 7.1 and PENDING A30 only)

- One sheet, two header rows (group names merged above function names), two rows per model (app, then remote),
  identity cells merged over both rows. Columns are found by header text, never by position, through an alias list
  for the identity columns (model code, SW ID, EEPROM ID, generation, built in / option, market, new or current,
  remarks, remote code). No model-code column: 422 naming the headers found. The control path is read from the row.
- Marks O, X and triangle, including look-alike characters and spaces; blank = unknown; any other text is a warning
  and leaves the value alone, never a silent blank. "Not found" (any case) in an ID cell = no ID. A link
  (`http`/`https` only) in a function cell goes to `manual_url`, never to a value. Numbers in ID cells are read as
  text. An ID that breaks the round 2 rules is skipped with a warning. Duplicate model codes or headers are a
  warning naming the rows; the first one counts.
- Which function a header stands for: a function whose own group and name it is comes first (retired ones too),
  then `catalog_function_headers`, then it is unknown and asked. So a new function named like an old header takes it.
- A column with no O, X or triangle at all is offered as **Ignore** by default; an unknown header can be Add,
  "same as" an existing function, or Ignore. The choice is remembered in `catalog_function_headers`, so it is asked
  once. Exception (added after review): a column ignored while it had no mark (`ignored_empty`, migration
  `20261225010000_catalog_header_ignored_empty`) is asked again when it gets marks, else later marks would be
  skipped without a word.
- File limits as for the case import (size, zip guard).

### Compare and confirm

- Order of rules for every cell and ID: **first** "the file says what the last file said" keeps the app value and
  asks nothing; only then the table in plan 7.2. The last file values are stored for every cell and ID whatever was
  chosen, also for Leave the IDs out, so importing the same file twice gives no changes and no questions.
- A first fill of IDs has an unknown start. "New set from date" needs a date in the round 2 range. Sets and periods
  are written only through the round 2 functions, inside the import transaction. Two models in one file with the same
  IDs make one set: its label is the existing one if the set exists, else Final when any of them is not New; a
  different label chosen for the same set is 422.
- `POST /catalog/imports/preview` (multipart) writes nothing and returns the diff and a `fingerprint` (file hash and
  the newest `catalog_changes` id). `POST /catalog/imports` takes the same file again with `decisions` and the
  fingerprint: under the catalog lock the fingerprint is compared again (409 when it moved), the diff is worked out
  again on the server, and a missing or non-matching decision is 422. One transaction with an explicit timeout; bulk
  inserts; one history row per model per import with the cells in JSON.
- After: a model that the file does not have is flagged until it returns; nothing is deleted; Thai names, classes,
  sets and values typed in TMT stay. `GET /catalog/imports`, `GET /catalog/imports/:id` for past imports.

### Web

`/catalog/import` (Upload, Check, Done as in 11, 11b, 11c; "Import from Excel" button on AC models for editors) and
`/catalog/imports` (past imports). Choices stay in the browser; after a reload the file is asked again. Nothing is
saved before Confirm, and the page says so.

## Acceptance

Plan 12.25, 12.26, 12.27 (markets and IDs), 12.29 (function), 12.30, 12.31. Tests to write first: the same file
twice (also after Keep, Leave the IDs out, Same as, Ignore) gives nothing; preview writes nothing; a failure midway
rolls everything back; a catalog edit between preview and confirm gives 409; merge keeps the old header working; the
matrix works by keyboard only. Reader tests use a generated workbook with made-up ACU-xx codes. The import is only
proven on that made-up file; the owner tries the real one.
