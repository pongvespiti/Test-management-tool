# Test cases library

The Test cases page is the library: choose a suite, narrow by section, search inside the suite, and open a case in a side sheet with Details, Comments, Results and History tabs. It is read-only for a viewer and editable for a lead or author.

## Sub-features

- `cases-suite` pick a suite in the left panel; sections list with counts (All cases 10, Power 2, Mode 2 ...).
- `cases-section` pressing a section filters the table.
- `cases-search` the search box "Search this suite: id, code, title, steps..." filters by id, title or step text.
- `cases-sheet` clicking a row opens the case sheet; `Close case details` closes it.
- `cases-viewer` a viewer sees the sheet without Edit / Clone / Delete.

## How to get to it (user POV)

- Sidebar `Test cases` (Thai: เคสทดสอบ).
- Open `/projects/1/cases`; add `?case=<id>` style links through "Copy link to this case".

## Driving it with drive.cjs

Preconditions:

- Launch is `READY`. The first suite is "Unit operation test (UO)" with ten cases `UO-001`..`UO-010`.

- **Open.** `d.go(page,'/projects/1/cases')`. The table shows "10 cases".
- **Section.** `page.getByRole('button',{name:'Power'}).click()`; the table shows `UO-001` and `UO-002` (two rows).
- **Search.** `page.getByLabel('Search cases in this suite').fill('standby')` (Thai: ค้นหาเคสในชุดนี้). Exactly one row remains: `page.getByRole('row',{name:/UO-001/})`.
- **Open the sheet.** Click that row. A sheet opens with the tabs `Details`, `Comments`, `Results`, `History` (Thai: รายละเอียด ...) and the buttons `Edit`, `Clone`, `Delete` for the lead.
- **Viewer.** `d.open({role:'viewer'})` and repeat: the sheet shows no `Edit`, `Clone` or `Delete`.
- **Read back.** the sheet shows the title "Power on from standby" for `UO-001`; the case list endpoint under `/projects/1` returns the same case (find the route in `apps/api/src/modules/cases`).
- **Proof.** `d.shot(page,'f5-en-case-sheet')`; `scripts/smoke-features.cjs` covers search and sheet for the lead (not the section click and not the viewer).

## Gotchas

- The page is split in a suite panel and a table; on a narrow width the sections hide behind the `Sections` toggle button.
- Search is applied with a short debounce: wait for the row count, not a fixed sleep.
- Do not press Delete or Clone while verifying: they change the scratch database and the case counts used by other recipes.
- The section click and the viewer recipe were checked by hand once (two rows; no Edit, Clone or Delete for the viewer) but are not in a script.
