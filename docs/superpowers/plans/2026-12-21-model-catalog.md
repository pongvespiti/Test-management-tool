# Plan: central model catalog (spec library phase 1a) and the road to the pilot

Status: proposal, waiting for owner approval (2026-12-21). No code yet. Update 2026-12-21: the owner cancelled the pilot for now, so the dates in the work-order table below no longer apply; the phases and sizes still do.

## Why

The spec library (PENDING A28) needs one list of AC models shared by every project, with the
capabilities of each model (modes, special modes, swing, sensors ...). The team keeps this in an
Excel workbook today and will keep editing it there for a while, so the catalog must be importable
again and again. Owner answers (PENDING A30): triangle = read only; capabilities are per control
path (App, Physical R/C); `**` in a model code stands for several sizes that all have the same
functions.

## What the workbook looks like (structure only, the real file never enters the repo)

- One sheet, 44 model families, two rows per family (App row, Physical R/C row). No family code
  appears twice; every code contains `**`.
- Identity columns: No, model code, SW ID, EEPROM ID (5 cells "Not found"), Gen, Built in / Option
  (8 blank), market code (6 markets), CUR / NEW, two remark columns, remote-control code.
- Two header rows: row 2 holds merged group names, row 3 the capability names.
- 37 capability columns in 8 groups: Mode 5, Special mode 13, Temperature 2, Air flow speed 3,
  Air flow swing 8, Humidity 2, Sensor reading 3, Unit LEDs 1.
- Two more group headers have odd data: "Energy demand/monitoring" is empty in every row;
  "GPS Interlock" holds manual links (20 URLs) and "Not found" (5), not O/X. The importer will read
  that column as the family's manual link unless the owner says otherwise.
- Cell values: O 1370, X 1127, triangle 36 (sometimes with a trailing space), blank 874. Blank is
  kept as its own state "not specified" (the R/C row is blank for many app-only features).

## Phase 1a: model catalog (proposed before the pilot)

Data (system-wide, not per project; new migration, ADR because it is the first cross-project data):

- `Capability`: group, name, sort order. Created and matched from the workbook header, never a
  frontend list.
- `ModelFamily`: code pattern (`FTKF**ZVMV` style), market, gen, fitment (built in / option /
  unknown), lifecycle (CUR / NEW), SW ID and EEPROM ID (empty + "not found yet" flag), remark,
  remote-control code, manual link, optional list of sizes, optional "used since app version"
  (not in the workbook, typed in by hand), retired flag, "missing from last import" flag.
- `FamilyCapability`: family x control path (app, remote) x capability -> state (supported,
  not supported, read only, not specified).

Logic in `packages/shared` (pure, tested): match a concrete code such as `ACU25X` to a family
pattern; parse cell values (O, X, triangle with or without spaces, blank).

Import (`packages/excel` + API):

- Upload the workbook, show a preview: families added, changed (with changed cells), missing from
  this file. Nothing is written until the user confirms.
- Re-import is an upsert by family code. A family missing from a later file is flagged, never
  deleted.
- Test fixture: a generated workbook with ACU-xx names that copies the real quirks (merged group
  row, two rows per family, `**`, "Not found", blanks, triangle with a trailing space).

Screens (mockups first, owner approves before code):

1. Model catalog list: search, filters (market, gen, CUR/NEW, retired), one row per family.
2. Family detail: identity fields, capability grid with App and R/C columns grouped as in the
   workbook, sizes, manual link.
3. Import dialog with the preview.
4. In the device library, a unit-model item shows the matching family (computed by the matcher,
   no change to the stored device library, so DUT, QR and Retire stay untouched).

Who may edit: proposal (default if the owner does not object) is that system admins import and
edit, and every signed-in user can read.

Lists such as markets and gens come from the data through the API, not from the web code.

Size: L, about 4 to 5 working days with tests and screenshots.

## Phase 1b: spec documents (proposed after the first pilot week)

Folders by feature (depth up to 3), documents with versions (file or link: Jira, Confluence,
Figma), light review on upload, change note required from version 2, models attached through the
catalog, automatic choice per model by "used since app version", link from the Run page.
Mockups exist only as unapproved drafts (`docs/mockups/drafts/spec-library/`) and need the changes
their README lists. Size: XL, about 8 to 10 working days.

## Order of work until the pilot (2027-01-04)

| Dates              | Work                                                                                                                                 |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| 21-22 Dec          | Mockups for phase 1a (TH and EN) for owner approval                                                                                  |
| 22-23 Dec          | UI review batch 2 on pilot pages (Reports tabs, Stuck view, stand page on phone, Log defect note rule)                               |
| 23-28 Dec          | Phase 1a build, tests, real-app screenshots against the mockups                                                                      |
| 28 Dec             | Freeze. Owner decides whether to merge `panupong/test-management` into `main` (the pilot installs `main`, see `docs/pilot-setup.md`) |
| 29 Dec - 3 Jan     | Owner installs on the real server (A7); fixes only                                                                                   |
| After pilot week 1 | F3b defect page, phase 1b spec documents, rest of the UI review queue                                                                |

Alternative if the owner prefers: F3b (defect page with Expected vs Actual screen) before the
pilot instead of phase 1a. Both do not fit together with a safe freeze.

## Risks

- New Year holidays: the owner's approvals and the install fall in the same window.
- Nothing after 15 Dec reaches the pilot without the merge decision.
- The workbook layout may change; the importer matches columns by header name, not position,
  and reports unknown headers in the preview instead of failing.
