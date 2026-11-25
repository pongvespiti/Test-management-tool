# Device library and Device under test table — design

Status: approved by the owner (2026-11-25) with the designer's calls below. Mockups (not in the repo, delivered to the
owner): `dut-designs-th/en.png`, `dut-in-test-plan-th/en.png`, `dut-more-options-th/en.png`,
`dut-large-data-th/en.png`.

## Why

In the team's paper test plan, the **Device under test** cell of a row is a small table: unit type,
unit model, software / firmware versions, phone, platform, OS version, resolution (sometimes display
mode, connection type …). Values repeated over several phones are merged vertically, as in Excel.
Columns differ per row (an air conditioner row has SW ID / SW OD; an adapter row has FW version and
connection type). In the team's Excel file these tables are pasted pictures, so they cannot be
edited, searched or reused.

In TMT the cell is plain text: typed by hand, or generated from the linked runs as
`KR_01: Android / 15` lines. It does not look like the document and repeats information the team
already keeps in **Environment lists**.

The owner wants:

- a **device library** where users decide freely what sits under what
  (RA → FTKF17 → SW ID, SW OD; iOS → iPhone 17 → OS 26, resolution 500 × 837;
  Adapter type → Gen 2 / 3 / 4 → firmware versions of that gen);
- to **pick the environment of a test run from the library** instead of typing row by row;
- the **Device under test cell as a table** that is filled from the library or the runs **and
  can always be edited by hand**;
- to **choose how the table looks** on screen and when printing, with colours;
- printing that shows the whole table, over several pages if needed, with the user controlling
  the page layout.

## Goals

1. A tree device library per project, any depth, every item has a **type**; replaces
   Environment lists.
2. "Pick from library" in the test run environment form and in the Device under test editor.
3. Device under test as a structured, freely editable table per test plan row, generated from
   runs when not edited.
4. Five web views, switchable per user: A clean table, B cards, C dark header with groups,
   D tree, F matrix with results.
5. Print / PDF with page setup (paper, orientation, margins, fit, repeated headers, sign boxes
   placement, page numbers, row splitting, manual page breaks) and a Device under test style
   (formal, A, B, C, D, F). Excel export uses the same page setup.
6. Project colours for the tables.

## Non-goals

- The run environment stays a list of `{ label, value }` pairs; runs are not migrated.
- The **Devices** register (physical devices, holder, status) stays separate from the library.
- No appendix pages for long tables (explicitly rejected by the owner).
- No per-user colours.

## Anti-goals

- The default printout must still look like the team's controlled form (black lines, grey header,
  no colour).
- Filling the cell must not be slower than typing the text today: typing free values must always
  work; the library only suggests.
- Long tables must never be cut off in print or Excel.

## Constraints

- Repo, seed, fixtures and tests use neutral names only (ACU-xx, Phone A …), never real product,
  model or company names. The owner's examples (RA, FTKF17, iPhone 17) are data the team enters.
- Editing a row's Device under test is a test plan edit: it goes through the existing
  `edit()` wrapper (`lockEditablePlan`, `markReviewsChanged`), so signatures are cleared.
- Cell comments keep the anchor `row:<id>:device` (the whole cell).

## Approaches considered

**Library**

1. *Keep Environment lists (one parent list per list).* Works today for Adapter type → Adapter FW,
   but a list can have only one parent list, so "SW ID under FTKF17" and "FW version under
   adapter" cannot both be expressed per item. Rejected.
2. *Free tree of plain text items.* Most freedom, but the system cannot tell that "26" is an OS
   version, so no table columns, no filtering, no reports. Rejected.
3. **Tree where every item has a type (chosen).** Any item under any item; the type becomes the
   column header; suggestions and reports keep working.

**Web view** — A, B, C, D, E (chips), F, G (text list), H (two panels) were shown.
**Owner chose A, B, C, D and F**, switchable per user.

**Long tables in print** — appendix page vs continue over pages. **Owner chose to continue over
pages** with user-controlled page setup.

## Decided by the owner

### 1. Device library (replaces Environment lists)

- Settings → *Device library* (the page that was Environment lists). Permission as today:
  `manageDimensions` (lead).
- An **item** = type + value (+ optional note). Items form a tree; any item can be placed under
  any item, at any depth; drag to move; order is kept.
- **Types** are a project list (label, colour). A type is picked from the list or typed new when an
  item is added; the editor suggests the types already used at the same place in the tree.
- Several children of one item may have different types (FTKF17 → SW ID 1.2.3, SW OD 2.0).
- Example the owner gave, which must work: Adapter type Gen 2 → FW 3.4.3, 5.0.0; Gen 3 → 1.13.12,
  1.16.0; Gen 4 → 3.12.3, 3.12.119.

### 2. Pick from library — test run environment

- New button "Pick from library" above the environment rows of the new-run and edit-run forms
  (also the session form, which uses the same editor).
- Picking an item fills that item **and its ancestors** as rows (type → label, value → value).
  Its children: if a type has one child value it is filled; if several, the user picks one
  (e.g. two OS versions under one phone).
- Several items can be picked at once (FTKF17 and iPhone 17).
- Rows stay editable; free typing stays allowed. Existing per-row suggestions keep working,
  now filtered by the tree (values under the value chosen in an ancestor row).

### 3. Device under test table (test plan row)

- Stored per test plan row as a table: ordered columns (header label, optionally the library type
  it came from) and rows of cell values. No table = **generated from the linked runs**
  ("from runs" badge); once edited it is stored ("edited by … " badge) and **Reset to values from
  runs** removes it.
- Generated table: one row per linked run environment; columns = the labels used by those runs,
  in library type order.
- Editor (dialog): edit cells, add / delete / reorder rows and columns, column header from a type
  or typed, typing suggestions from the library filtered by the values to the left in the same
  row, choosing a suggestion fills the item's children into existing / new columns,
  "Fill from test runs", "Pick from library" (tick items; rows = every combination of unit-side
  × phone-side items, or one row per item; missing columns added), attach picture (existing
  pictures of the cell stay).
- Display merges a cell with the cells below while the value is the same **and** the cells to its
  left are merged too (Excel-like), in every view and in print / Excel.
- **Quick edit in place**: double-clicking a value in the Device under test cell of the test plan
  table edits that value right there (Enter saves, Esc cancels); the dialog is for bigger changes.
- Existing rows with typed text in `device` and no table keep showing the text; the editor offers
  to turn it into a table (one row per line).
- Compare with another step: a changed table marks the cell as changed.

### 3b. Values typed outside the library

- Values typed in a run or in the editor that are not in the library are **not added
  automatically**. They are saved in the run / table as typed. The library page lists
  "Values not in the library" (label, value, used by n runs); a lead adds them one by one or
  several at once, choosing where in the tree they go, or maps them to an existing item
  (which respells the runs, as "normalize runs" does today).

### 4. Web views (per user)

- A switch above the test plan table: **A clean table · B cards · C dark header with groups ·
  D tree · F matrix with results**. The choice is remembered per user; the project default is set
  by a lead in Settings (initial default A).
- F: rows = phones, columns = units (the axes are chosen in the switch, defaulting to the phone-side
  and unit-side types); each cell = result of the run(s) whose environment contains both values;
  "—" = no run.
- Limits before "Show all" (project settings, defaults): A / C **5 rows**, B **6 phone cards per
  unit**, D **8 leaves**, F **8 rows × 4 columns**. "Show all" opens a **side panel** with the full
  table, search, filter by column and group by unit or phone; the test plan stays in place.
- "Collapse all" turns every cell into a one-line summary ("2 units · 8 phones · 16 combinations").

### 5. Print / PDF and Excel

- Never shortened, no appendix; tables continue over pages.
- Page setup panel on the print page with a live preview:
  paper (A4, A3), orientation, margins (narrow / normal / wide), fit to width or 100 %,
  page header (title, Doc No.) on every page or first page only, sign boxes on first / every /
  last page, repeat table header on every page (on), page numbers "Page x / y" (on),
  a row longer than a page: continue on the next page with headers repeated, or move the whole
  row to a new page, manual page breaks (click between rows in the preview; "new page per topic"),
  Device under test style (formal · A · B · C · D · F), blank signature boxes.
- The page setup is saved per test plan.
- Formal is the default style and is black and white like the team's form.
- Excel export uses the same page setup (paper, orientation, fit to width, print titles, row
  breaks) and the style **formal, A or C**; B, D and F fall back to formal. The table is made of
  real cells: the Device under test column becomes a block of sub-columns under a merged
  "Device under test" header, and each plan row spans as many sheet rows as its table has rows
  plus one, with the other cells of the row merged vertically.
- **Sub-headers per row (owner's choice)**, in formal print and Excel: the first line of each
  plan row is that row's own Device under test header (light grey), as in the paper form. The
  block is as wide as the row with most columns; a row with fewer columns leaves the right-most
  sub-columns empty. No shared sub-header for the whole document.
- The print page tells the user to switch off the browser's own header / footer.

### 6. Colours

- Project-wide (lead, Settings): table header background, header text, merged-group fill,
  striped rows; colour per type (library); optional header colour per type (column).
- Preset palette of 8–10 colours plus custom; warning when header text contrast is too low.
- Used by the web views, "As on screen" print styles and Excel A / C. Formal print ignores them.

## Designer's calls (owner may change)

- Library storage: one JSON document on the project (`projects.device_library`: types and items),
  validated by a shared schema and saved whole, created lazily from `env_dimensions` on first read:
  each list becomes a type, its values items under the items of the parent list's matching value;
  values listed under "Any" become top-level items of that type. (Revised from "new tables" while
  planning: same pattern as the lists today, small data.)
- Moving items in the library is done with menu actions (Move up / down, Move under…); drag and
  drop is deferred (the app has no drag-and-drop library yet).
- The existing features that read the lists (run form suggestions, normalize runs, rename value,
  report label order) are moved to the tree with the same behaviour.
- Per-user view choice is stored server-side on the user (new user preference), so it follows the
  user across browsers; the collapse state is per browser.
- Page setup and manual page breaks are stored on the plan.
- Result per pair in F uses the run's judgement; when several runs match a pair, the worst result
  wins.
- **Groups (unit side / phone side)** = the top-level branches of the library: an item belongs to
  the group of its top-level ancestor's type (e.g. Type RA …, Platform iOS …, Adapter type …).
  "Every combination" crosses picked items of different groups; the collapse summary counts per
  group; F's default axes are the two groups with most values, changeable in the switch. No extra
  field on types.
- **F on an edited table** reads the stored table (rows / columns from it) and matches runs by
  value; "—" where no run matches.
- **Generated table**: no run code column; re-runs: only the latest run of each environment is
  used; identical rows appear once.
- **Page setup is presentation only**: stored apart from the document, does not go through
  `edit()`, does not clear signatures, may be changed on a completed plan (`writePlans`).
- **Labels without a type**: run labels and typed headers are matched to type names
  case-insensitively; unmatched columns come after typed ones in first-seen order and get no
  library suggestions.

## Left to the builder

Exact table / column names, JSON shapes, API routes, component structure, how the preview
paginates, palette colours, and the order of work. A sensible order: library + migration →
pick from library in runs → Device under test table and editor → views A/B/C/D/F → print page
setup → Excel → colours.
