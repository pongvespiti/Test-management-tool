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

## Next task here: R4 Excel for Device under test

Export the Device under test table with real cells (sub-columns, merged cells like the screen,
per-row sub-header), using the same page setup as the print page (paper, orientation, margins,
fit, repeat header, signature boxes, page numbers, breaks). Styles: formal (black lines, grey
header), A and C (colours); cards (B) and tree (D) fall back to the formal table. Read
`docs/superpowers/specs/2026-11-25-device-under-test-design.md` (section on Print / PDF / Excel)
and `docs/superpowers/plans/2026-11-26-device-under-test.md` before starting. The shared
`DeviceTable`, `mergeSpans` and `resolvePrintSetup` in `@tmt/shared` are the inputs.

Tests: `pnpm --filter @tmt/excel test`.
