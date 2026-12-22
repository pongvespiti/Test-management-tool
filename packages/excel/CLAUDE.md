# packages/excel — Excel / CSV import and template-based export

- `src/import/*` reads workbooks (hidden sheets flagged, header-row auto-detect, merged cell
  fill-down, group rows, column synonyms, zip-bomb guard) and CSV (JUnit XML is parsed in the
  API's `modules/automation`). It feeds the API's import wizard (preview → dry run → commit).
- `src/export/*` generates reports **from the team's controlled .xlsx used as a template**
  (placeholders for plan fields, environment fields and case rows; the Test-ID sheet is cloned once
  per run). Formatting, merged cells, logos and print setup come from the template, so the output
  matches the controlled form 100%. Direct OOXML (zip/xml) manipulation is used, not a heavy
  spreadsheet library. `pnpm --filter @tmt/excel template:build` builds the default template.
- Do not commit the lab's real workbooks; tests use generated fixtures.

## Files from outside

Both imports open a workbook only through `load-xlsx.ts`, after `assertSafeZip`. ExcelJS builds one object per cell of
every merged range, drop-down range, named range and column range, so a file of a few KB could fill the memory: merges
are taken out and read by `Grid` inside the row and column limits, the other ranges are not read at all, and too many
cells, merges, links or warnings give `FILE_TOO_LARGE`. Do not call `workbook.xlsx.load` for an uploaded file anywhere
else (the older stand sheet import of the API, `stand-sheet.ts`, still does). Proven by `test/import-hostile.test.ts` and `test/catalog-hostile-text.test.ts`.

## Model workbook of the product catalog

`readCatalogWorkbook(buffer, fileName)` (`src/import/catalog.ts`, parts in `src/import/catalog/`)
returns the `CatalogWorkbook` of `@tmt/shared`; the comparison with the catalog is
`compareCatalogImport` there. Columns are found by header text (`aliases.ts`, English and Thai), the
App / R/C column by what its cells say. Whatever cannot be read is left out **with a warning**, never
taken for a blank. Tests, also those of the API, make their file with `catalogWorkbook()` or
`quirkyCatalogWorkbook()` from `@tmt/excel/testing` (`test/fixtures/catalog*.ts`, made-up names).
Known limit: a formula without a saved result reads as blank (ExcelJS does not tell them apart).

## Function support of the product catalog

`functionMatrixWorkbook` (`src/export/function-matrix.ts`) writes one sheet per control path and a
sheet "Filters" from rows and columns that the API has already filtered. Texts of the database go in as
plain strings (never as a formula object), so `=1+1` stays text.

## Device under test in Excel (R4, done)

The built-in test plan workbook (no template chosen) is written by the API, not by this package:
`apps/api/src/modules/templates/test-plan-xlsx.ts` (sheet, page setup) and
`device-table-xlsx.ts` (the table as real cells, merged like the screen with `mergeSpans`). Page
setup comes from the plan's `PrintSetup` (paper, orientation, margins, fit to width, repeat header,
page numbers, sign boxes first/last, manual and per-topic breaks). Styles: formal, A, C (A and C
use the project's table colours, a type's header colour and group name; formal ignores them); B, D
and F fall back to formal. Known limits: sign boxes "every page" act as "first", "long rows" cannot be
honoured (Excel rows do not split), ExcelJS does not read page breaks back (tests check the XML).

Tests: `pnpm --filter @tmt/excel test`.
