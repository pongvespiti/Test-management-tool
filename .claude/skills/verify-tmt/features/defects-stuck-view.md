# Defects page stuck view

The Defects page has quick views in front of the filter bar. "Stuck > N days" (N from the project settings, 3 in the demo) keeps only defects open longer than N days; Closed and Rejected never count. The list shows a count line and a footnote that explains the rule, and the detail pane on the right follows the selected defect.

Approved mockup to compare with: `docs/mockups/approved-queue/A20-Defects-stuck-EN.png` (TH: `-TH`).

## Sub-features

- `stuck-pill` the orange pill "Stuck > 3 days" with its count; pressed while the view is on.
- `stuck-count-line` "2 defects stuck more than 3 days" above the list.
- `stuck-footnote` the explanation under the list.
- `stuck-list` only defects older than N days in an open status are listed, grouped by status.
- `stuck-leave` pressing `All` or another view turns the filter off and the footnote disappears.

## How to get to it (user POV)

- Sidebar `Defects`, press the `Stuck > 3 days` pill.
- Open `/projects/1/defects?stuck=1`.

## Driving it with drive.cjs

Preconditions:

- Launch is `READY`. The seed back-dates some defects (`backdateDemoDefects`), so at least two are stuck (`BUG-4`, `BUG-2` at the time of writing).

- **Open the view.** `d.go(page,'/projects/1/defects?stuck=1')`. The pill `getByRole('button',{name:/Stuck > \d+ days/})` has `aria-pressed="true"` (Thai: ค้างเกิน N วัน).
- **Count line.** `getByText(/defects? stuck more than/)` reads "2 defects stuck more than 3 days" (Thai: ค้างเกิน 3 วัน). It equals the number on the pill (`getByRole('button',{name:/Stuck > \d+ days/})` text).
- **Footnote.** The text "Closed and Rejected never count" is visible under the list.
- **Read back.** `d.api(page,'GET','/projects/1/defects?stuck=true')` (or the facets endpoint) lists the same defects; each is older than the project's stuck days and not Closed or Rejected.
- **Leave the view.** `page.getByRole('button',{name:/^All/}).click()` (the pill label includes its number, for example `All 11`; that number is the all-defects total). `aria-pressed` of the stuck pill becomes `false`, the footnote is gone and the "defects stuck more than" count line disappears (it only exists in the stuck view).
- **Proof.** `d.shot(page,'f3-en-stuck')` and the read-back; compare with the mockup.

## Gotchas

- "Open 6 d" and "changed 13 min ago" are relative to the seed time; compare structure, not the numbers, with the mockup.
- Stuck days is a project setting (Settings); a project with a different value changes the label and the list.
- The right-hand detail pane shows the first defect automatically; its content is not part of this feature.
- `scripts/smoke-features.cjs` covers the pill, the count line and the footnote (not the leave step).
