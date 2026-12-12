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
