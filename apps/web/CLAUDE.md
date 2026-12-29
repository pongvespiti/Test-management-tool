# apps/web — Next.js 16 web app

Follow the root `CLAUDE.md` and `docs/conventions.md` (Web section).

- Layout: `src/app` routes only (one feature component per page) · `src/features/<feature>` pages,
  dialogs, tables, hooks, tests · `src/components/ui` shadcn primitives (change only for design
  tokens) · `src/components/common` shared pieces · `src/services` **all API calls** (React Query
  hooks, keys in `keys.ts`, only `services/client.ts` calls `fetch`; no axios) · `src/lib` routes,
  forms, status colours · `src/providers` · `src/test` render helpers/mocks.
- UI is **shadcn/ui everywhere** with Tailwind utilities. Plain `<table>`/`<button>`/`<input>` only
  in the cases listed in `docs/conventions.md` (“shadcn first”); use `IconButton`, `ClearButton`
  and `ExpandToggle` from `components/common` for icon actions, × and chevrons. Keep the approved look: grey
  page with cards, palette in `src/app/globals.css`, status colours in `src/lib/status.ts`.
- Data lists and limits come from the backend: `useOptions()` (`services/options.ts`). Never add a
  constant list for backend-owned data. Forms: react-hook-form + shared Zod schema.
- Build URLs with `routes`; URL state in search params (inside `<Suspense>`); permissions via
  `useProject().can(...)`; feedback via `notifySuccess/notifyError`, `QueryState`, `EmptyState`.
- Tests: `pnpm --filter @tmt/web test` (Jest + Testing Library). Use `renderWithProviders()`,
  `mockApi` from `features/cases/test-utils.ts` (returns `testOptions()` for `GET /options`),
  `findByRole` for things that load asynchronously. Import Jest globals from `@jest/globals`.

## Theme (New design colours, 2026-12-03)

Tokens in `src/app/globals.css`: the owner switched to the colours of the "New (full redesign)" canvas (page #f4f5f7, text #1b1f2a, muted #5b6272, primary #2552d9, chips #eef2ff/#243b9e, border #e6e8ed, input #d5d9e0, thin card shadow, flat primary button). Kept from theme B: radius 0.75rem, Inter for English then IBM Plex Sans Thai (`@fontsource`), uppercase column headers only (`ui/table.tsx`), selected menu item = white card, blue text, blue left bar. The design for every list menu is now that canvas (claude.ai artifact "TMT list redesign mockup", page "New (full redesign)"; rollout plan `docs/superpowers/plans/2026-12-02-new-design-rollout.md`).

## Test runs list

`features/runs/project-runs-page.tsx` (route `/projects/<id>/runs`, menu "Test runs" in Testing; "Test plans" no longer highlights for run pages' list): filters in the URL (`q, plan, topic, suite, status, tester (id|me), build, from, to, page`, `use-project-runs-url-state.ts`), data from `useProjectRuns()` (`GET /projects/:id/runs`). A row opens the run; the plan link opens the owning plan. The plan page tab "Judgement & runs" (overview, overall judgement, runs by topic) has "View in Test runs" (`?plan=<id>`); the old paper sign-off card is gone, `signed-copy-note.tsx` only shows a scan attached before (download/remove). `new-run-dialog.tsx` asks for the plan (not completed ones) and then reuses `features/plans/new-run-form`. Run page breadcrumbs still go Test plans → plan → run.

`features/topics/topic-suite-filter.tsx` (two pickers: Topic, then a Sub topic under it; `nextTopicSuite` drops a sub-topic of another topic) + `topic-choices.ts` (topics from the suites; a suite without a topic stands for itself) are used by Test runs (choices from `useSuites`) and by My work → "My topics" (URL `topic`, `suite`; the server filters `GET /topics` and returns `filterOptions` so the choices do not shrink). "Waiting for me" is not filtered. My work page (R5a, board 2B): My topics, then an Activity card (Day / Week / Month with calendar stepping `shiftPeriod`, Today, Copy summary; three tiles Cases tested / Time spent / NG found, results by release and build, By day, defects), then "Waiting for me" as a grouped table (`waiting-model.ts` groups NG / Blocked / Untested with the text filter, `waiting-table.tsx` folding group headers, columns Priority/Run/Build/Due/From hidden through View options, key `tmt:myWorkHiddenColumns`). Team page (R5a, Team board): `WorkloadTable` with `onPick` gives sortable titles (`sortWorkloadBy`) and a click on a person sets URL `person` (the server filters `GET /topics` by `userId`); Topics card has a `FilterBar` (search, quick filters Unassigned / Overdue in URL `show`, Person chip) and the count `N topics · N runs`; the quick filters and the search work in the browser (`team/team-model.ts` `filterTopicGroups`, counts summed again from the kept runs).

`components/common/filter-bar.tsx` (`FilterBar`, `FilterField`): the one-line filter bar of the New design (boards 1B/2A), used by Test runs and Defects (R1). One line: the search box, a chip `Name: value ×` per filter in use (`maxChips` = 2; the rest fold into a dashed "+N more" popover that lists them, each removable), "+ Filter" (searchable list of what can be filtered by, "in use" marked, then that filter's menu with a back arrow), "Clear all" and the View menu at the right; `below` is the line under it (count, Expand/Collapse). A chip opens its own menu. Menus: `value-menu.tsx` (`ValueMenu`: tick one or more values, each with its count, search from 7 values, "N selected · Clear"; `single` for Topic; `chipText()` gives "First, +N"), `date-range-menu.tsx` (Today, Last 7 days, plus "This release (name)" from `features/runs/release-preset.ts`, then a custom From/To). Counts come from `useRunFacets()` / `useDefectFacets()`. The values of each menu come from `options.values` (server, R1.5); forms still import the shared enum lists until their round moves them. `quick-views.tsx` (`QuickViews`, `FilterBar` slot `quick`, right after the search): ready-made filters as pills with counts, one pressed (`null` when the filters match none); Defects uses All / Open / In progress / To verify / Closed (owner's choice 2A, 2026-12-07; `features/defects/defect-views.ts`; ids and statuses from `options.defectViews`, counts from the status facets) in place of the old "Open defects only" toggle; a status set that matches a view shows as the pressed pill, not as a chip. `paging-footer.tsx` (`PagingFooter`, `pageSizeOf`): "1–25 of 64 test runs · Rows per page · ‹ Page 1 of 3 ›"; the choices and default come from `options.paging.listPageSizes`/`listDefaultPageSize`, the chosen one is `size=` in the URL (kept by Clear all); lists wait for the options before loading. URL lists: `lib/url-lists.ts` (`idsOf`, `peopleOf` with `me`, `enumsOf`, `listParam`). Test runs URL: `plan`, `suite`, `tester`, `build` take several values (`topic` stays one); Defects URL: `status`, `severity`, `priority`, `release`, `build`, `assignee` (several). `view-options-menu.tsx` and `hooks/use-hidden-columns.ts` stay for Test runs (`tmt:runsHiddenColumns`); Defects no longer has columns. Defects is a console (R3a, board 3A): `defects-page.tsx` = filter bar + the queue (`defect-queue.tsx`: rows with severity dot, title, "KEY · severity · link · Jira key", time since change; grouped by status in the server's status order by `defect-queue-model.ts`, "Group by Status | None" remembered in `tmt:defectsGroupBy`) beside the inspector (`defect-inspector.tsx`, from 1024px: key, severity, status, title, `DefectWorkflow` with the next-step buttons, assignee/priority/release/build/Jira/updated, expected, actual, evidence, Reassign menu, Open full page). The selected row is `open=` in the URL (first row until another is picked); below 1024px a row opens the full defect page and the pane is hidden. Defects also has "Sort by" (`defect-sort-menu.tsx`; choices `options.values.defectSorts`, URL `sort`, default = most recently updated), the picked defect in the URL (`open=`; picking keeps the page), a drag handle between queue and pane (`components/common/pane-resizer.tsx` + `hooks/use-pane-width.ts`, 360–560px, arrows/Home/End, `tmt:defectsPaneWidth`), and "Fixed in …, waiting for retest" for resolved defects (`retestNote`). Defect workflow (R4b): `defect-workflow.tsx` shows the 7-step line (New → … → Closed; Reopened counts as Open, Rejected ends the line) and the buttons from the defect's `allowedTransitions`; "Send for verification" opens a dialog with a required "Build with the fix" select (`needsBuild`, sent as `fixedInBuildId`); `retestNote` shows "Fixed in …, waiting for retest" for Resolved and Ready for Verification. The 19.1 mockups in `docs/mockups/runs-filter-bar/` are superseded by the canvas.

Test runs (R2, board 2A) is grouped by Topic → Sub topic by default: the "Group by" segmented control (Topic › Sub topic | None, remembered per browser by `hooks/use-stored-choice.ts` under `tmt:runsGroupBy`) and Expand all / Collapse all sit in the `below` row of `FilterBar`, the "N test runs in M sub topics" summary at its left. Grouped or not it is ONE paged list with the paging footer: `GET …/runs?group=topic` returns the runs in group order (Topic, Sub topic, most recently changed) so a page can be cut anywhere; `run-group-layout.ts` (`layoutRuns`) puts the topic and sub topic header rows in front of the first run of each group on the page, with the count and summed results from `useRunGroups()` (`GET …/runs/groups`, same filters) and "(cont.)" when the group began on an earlier page; `run-groups-table.tsx` draws them (folding a group hides its runs on that page; everything starts open). Row and head are shared with the flat table (`run-table-parts.tsx`): Test ID cell = code, "Topic › Sub topic" (only in the flat list; once when the suite has no topic of its own), scenario (hidden when it equals the suite name), build; the "⋯" row menu (Open run, Open plan, Copy link). The View menu is named "View" (Row height Comfortable/Compact, kept in `tmt:runsDensity`, then columns). Rows show the tester's initials avatar. "Export CSV" reads every page of the filtered list (`fetchAllProjectRuns`, 500 a request) and saves `runs-csv.ts` output.

## Pinned columns (Test runs and Test cases, 2026-12-22)

`components/common/pinned-cells.ts` (`const [attach, pins] = usePinnedCells(columns, pinned, end)`): spread `pins.cell(id, className)` on every header and body cell and give the `Table` `ref={attach}`. Offsets are measured from the header cells; nothing is pinned while the whole table fits, and a pin that would leave less than 160 px for the rest scrolls along. Rows need an opaque background (`bg-card`, header row `bg-muted`), because a pinned cell inherits it. The choice lives in `usePinnedColumns` + the `pins` prop of `ViewOptionsMenu`: Test runs `features/runs/runs-table.tsx` (default Test ID, Actions), Test cases `features/cases/case-columns.ts` (default ID with its tick box; custom field ids are `field:<key>`). `ScrollEdges` starts its fades beside the pinned columns. Both tables fit 1280 px with the menu open, so check their column widths when a column is added. Tests: `test/table-layout.ts` (`mockTableLayout`).

## Test cases list (R4, board 1A)

`features/cases/case-toolbar.tsx` composes the shared `FilterBar` for the case list: search (this suite), the "Mine" quick view (owner = me), chips and "+ Filter" menus Status, Priority, Owner (Me + testers/leads of the project), Type (Normal / Abnormal / Boundary) and Tag (one), each value with its count from `useCaseFacets()` (`GET …/suites/:id/cases/facets`, each menu counts with its own filter left out). URL (`use-cases-url-state.ts`): `q, type, status, priority, owner (ids or me), tag, size, page`; `ownerId` is a real field of the case (default = creator; form field "Owner" lists testers/leads; table column "Owner" with the avatar). Bulk bar: "Assign owner" (dialog, UserSelect limited to tester/lead) and "Clear owner". Boundary has its own badge tone. The table has a fixed layout with explicit widths from `lg` (`case-column-widths.ts`: automatic widths measured from the page by `use-natural-widths.ts`, the title takes the rest). Custom fields are columns while they fit, else lines under the title (layout A, picture `docs/mockups/approved-queue/case-list-fields/`; `useFieldsUnder`; Type is then a chip and Owner an avatar). Every heading has a handle (`components/common/column-resizer.tsx`, `use-column-drag.ts`); widths are kept in `tmt:casesColumnWidths` (`hooks/use-column-widths.ts`) and cleared by "Reset to default". The layout is held while a width changes, else the handle in use could disappear. `case-library-layout.tsx` holds the page grid and the handle of the suite box (`tmt:casesSectionsWidth`); the list always keeps 560 px. Case type labels stay English in Thai. Column titles ID, Title, Owner and Updated sort the list on the server (`components/common/sortable-head.tsx` `SortableHead`/`nextSort`: ascending, then descending; URL `sort`, `dir` (asc left out); choices `options.values.caseSorts`). The "Sections" button at the front of the bar (`sections-toggle.tsx`, owner's choice 3B) folds the suite/section panel away (`tmt:casesSectionsPanel`, per browser); folded, the suite picker (`SuitePicker` from `suite-panel.tsx`) and a Section chip (× = whole suite) sit in the bar and the table takes the full width.

## Small lists (R6a, boards 4A and 4G)

- Shared pieces: `components/common/row-menu.tsx` (`RowMenu`: the "⋯" menu, items with `visible`/`disabled`/`destructive`), `simple-list.tsx` (`SimpleListGroup`, `SimpleListRow`, `SimpleList`: two-line rows, facts at the right, row menu), `group-by-menu.tsx` (`GroupByMenu`: "View options · Group by …", Team uses it too), `SearchInput` `count` (number inside the box), `PageHeader` `meta` (muted text beside the title), `formatDateSpan` in `lib/format.ts`.
- Test plans (`plans-page.tsx`, board 4A): one card with the filter bar (search with the plan count, status pills All/Draft/In progress/Completed, + Filter › Release with counts (URL `release`, filtered in the browser), View options Group by Release | None in `tmt:plansGroupBy`), `plan-list-table.tsx` (release header rows with dates, fold per group; title, "doc no. · N runs", one-line suites; Progress, Judgement, Status, Updated; `plan-row-menu.tsx` Open / Export Excel / Print / Duplicate / Delete). Duplicate opens `PlanFormDialog` with `copyFrom` (`planCopyValues`: same release, template and texts, empty Doc No. and dates; runs not copied). Cells shared with the dashboard table: `plan-cells.tsx`. "N in progress" beside the title. Model: `plan-list-model.ts`.
- Releases (`releases-page.tsx`, board 4G, owner's choice 1A): search with the count, groups Active / Planned / Completed (`release-list-model.ts`), two-line row (dates or "No dates yet", description), "N plans · N builds", row menu Edit/Delete; a click folds the builds open (active releases start open, `buildsOpen`); builds have a row menu (Edit/Delete) and Add build.
- Shared steps and Case sets (board 4G): one search box with the count inside and simple rows with a row menu (Open / Edit / Delete). Case sets are grouped by suite (`case-set-model.ts`), the suite select is gone; delete confirmation shared through `use-delete-case-set.ts`.

## Devices and Exploratory sessions (R6b, boards 4C and 4D)

- Shared parts added: `components/common/underline-tabs.tsx` (`UnderlineTabs`: links with a line under the open one), `group-header-row.tsx` (`GroupHeaderRow`: chevron, name, count, optional aside; Plans, Devices and Sessions use it), `hooks/use-folded-groups.ts` (`useFoldedGroups`: which groups are folded shut).
- Typed work is not lost silently: a dialog or panel with a form uses `hooks/use-close-guard.ts` (`useCloseGuard({ changed, saving, onClose })` for X, Esc, outside press, Cancel and Back; it includes `useLeaveGuard` for links). Gate `changed` with `open`, call `onClose` directly after a save. A form drawn elsewhere uses `useFormClose` and passes `closeRef`.
- Devices (`devices-page.tsx`, route `/projects/<id>/devices`): `devices-header.tsx` draws the title (meta "N in use · N in repair") and the three tabs Lab devices / Library (`?tab=library`) / QR stickers (`/devices/stickers`, `device-stickers-page.tsx` now sits under the same header). The lab tab loads every device once (`useDevices(projectId)`, no server filters) and filters, counts, sorts and groups in the browser (`device-list-model.ts`): search, quick pills Available and Held by me (`activeQuickView`/`withQuickView`; the pressed pill replaces its chip; clicking it again clears), + Filter › Kind / Status / Holder with counts, View options Group by Kind | Status | None (`tmt:devicesGroupBy`), sortable Device / Status / Holder (URL `sort`, `dir`), the device count before View options. URL: `q`, `kind`, `status` (lists), `mine=true`, `sort`, `dir`, `tab`. `device-list-table.tsx`: a Take button on free devices, row menu Take / Return / Send to repair or Back from repair / Edit / Delete (permissions as before), "Not in the library · Link…" kept on the second line; `use-device-actions.ts` holds the actions and their toasts. Kinds and statuses come from `options.values.deviceKinds/deviceStatuses`.
- Exploratory sessions (`sessions-page.tsx`, board 4D): one card with the search (count inside), Everyone | Mine (server `ownerId`), View options Group by Status | Release | None (`tmt:sessionsGroupBy`, default Status; statuses from `options.values.sessionStatuses`); `session-list-model.ts` (search, sort by time, grouping), `session-list-table.tsx` (Session = key + title, Tester, Release · build, Time sortable, Notes, Defects, Started, row menu Open / Start, Complete or Resume session / Delete); a status pill follows the title when the list is not grouped by status. The step logic is shared with the detail page in `session-actions.ts` (`useSessionRunner`, `nextSessionAction`); `use-now.ts` is the clock hook. The status filter pills of the old page are gone (grouping replaces them). `formatMinutes` now reads in Thai.
- i18n: a text can carry a context after `|` (`Open|menu`): the context is never shown, it only lets the same English word have another Thai text (status "Open" = เปิดอยู่, menu item = เปิด). Row menus of Plans, Shared steps, Case sets and Sessions use `Open|menu`.

## Requirements and Case reviews (R6c, boards 4B and 4E)

- Shared: `components/common/bulk-bar.tsx` (`BulkBar` + `BulkBarButton`: the light-blue bar of the owner's variant A, 2026-12-09, same colours as `SelectionBar`: tick box for all/some/none, "N selected", the list's actions, Clear; props `count`, `total`, `onSelectAll`, `onClear`), `features/requirements/requirement-pills.tsx` (`TogglePills`: quick filters that can be on together, with counts).
- Requirements (`requirements-page.tsx`, board 4B): one card with the filter bar (search with the count inside, pills "No cases yet" / "Text changed", + Filter › Source with counts, View options Group by Source document | Source | None in `tmt:requirementsGroupBy`), `requirements-table.tsx` (tick box per row and for all, sortable Requirement / Cases / Updated, "Text changed" badge, red "No case", row menu Open / Link cases / Open in Jira). The list loads once and `requirements-model.ts` filters, counts, sorts and groups in the browser (URL `q`, `source`, `nocases`, `changed`, `sort`, `dir`). Ticked rows open the light-blue bulk bar (above the table): Link to cases (`BulkLinkCasesDialog` adds the picked cases to every ticked requirement, `useAddCasesToRequirements`), Mark text change as reviewed, Delete.
- Case reviews (`reviews-page.tsx`, board 4E; A + B + C approved 2026-12-09): the queue loads once (`mine=false`); `reviews-model.ts` applies the scope Assigned to me | Any lead | All (URL `scope`, the old `mine=1` still opens Assigned to me; default All) and the search (`q`), groups by suite (oldest request first). The list is a 400px column (grey "Select all" row that turns into the light-blue bar when a row is ticked, nothing shifts; tick box per row, title + "ID · section · requested by · reviewer", age; the picked row has the blue left bar; no Approve button on rows, the card has it); the card at its right is wide (`review-aside.tsx`, sticky, scrolls inside, decisions pinned under it): ID · version, **Expand (E)**, title, who asked and the note, shadcn Tabs **Full case | Side by side | Changes only** (remembered in `tmt:reviewMode`), a banner "N changes since vX" with the kinds of change and the colour key, other field changes (title, priority, tags … word by word), meta (Suite · Section, Priority, Estimate, Linked requirements), Precondition, then the steps (`review-case-body.tsx`: table with edited lines amber, new green, removed red and Edited/New/Removed badges; Side by side = older version left, current right, for text cases Procedure and Expected result in two boxes). Pure logic in `review-case-model.ts` (`diffSteps` aligns the step lists by longest common run, pairs unmatched old/new lines in order as edited, `diffCase`, `ChangeItem` list, Status moves are not changes) and `reviews-model.ts` (`wordDiff`, `textDiff` = line by line, then word by word; two lines with under 40% in common show as one dropped and one added line). `use-review-diff.ts` compares with the newest older version whose content differs (a version that only moved the case through the review workflow is skipped; the reader's "Compare with" picks any older one). No new API: the queue already returns the whole case and `GET …/cases/:id/versions` the stored versions. Expand (button or key E; not while typing or with a dialog open) opens `review-reader.tsx`, a full-screen shadcn Dialog: queue at the left (Filter queue, Hide queue), the whole case in the middle, the Review column at the right (Compare with, numbered list of changes, "Note to the requester", Approve, Send back with a note; a decision calls `useReviewDecision` and moves to the next case); J / K = next / previous, Esc closes. The bulk bar has Approve selected (per suite, as before) and Send back with a note (`bulk-send-back-dialog.tsx`, one required note for every ticked case).
- Thai keeps three team words in English: Test ID, Tester, Build (the Thai texts hold the English word, also in the nouns used by `pluralize`).

## Test plan table

`features/plans/test-plan-form.tsx`: a row marked “Not tested in this step” is one line on screen (chevron to open, per topic block state in `TopicRows`, always open in review mode). On screen only the Sub topic column is pinned while the table scrolls sideways (a collapsed grey row is not pinned), text is left-aligned except No./Topic/Sub No. and the "—" of empty columns, and `plan-columns-menu.tsx` (Columns menu, hidden columns kept per browser in localStorage) hides optional columns on screen only. Print (`test-plan-print.tsx`) and Excel also make it a short row without pictures (print: content clipped to about 3 lines; Excel: row height at most `NOT_TESTED_ROW_HEIGHT` in `test-plan-xlsx.ts`).

## Device under test (the part most recently built)

`features/case-sets/`: Case sets page (list + detail sheet), `AddToCaseSet` bulk action in the library, `CaseSetField` used by the new-run form and the add-cases dialog. Traceability filters live in `features/reports/traceability-format.ts` (state in URL params `tq`, `tsuite`, `tsource`, `tstate`).

Files in `src/features/plans/`:

- `device-table-view.tsx` (view A, variants `screen` / `formal`, double-click quick edit),
  `device-table-views.tsx` (B cards, C grouped, D tree, F matrix, limits + Show all),
  `device-table-format.tsx` (type dot, monospace pills for versions, spaced resolution, platform
  hint), `device-table-footer.tsx` (from runs / edited by + Reset, summary, Collapse per row),
  `device-view-bar.tsx` (view switch, matrix axes, Collapse all; per-user view saved on the server,
  collapse flag in localStorage), `device-table-sheet.tsx` (Show all side panel).
- Editor: `device-table-editor.tsx` (seamless grid, drag to reorder columns, dots: library =
  indigo, own = grey, toolbar: Pick from library / Fill from test runs / Row / Column / Attach
  picture), `device-suggest-input.tsx` (suggestions with parent + details, "Use … (typed)"),
  `device-table-model.ts` (pure table edits), `pick-from-library-dialog.tsx`.
- Print: `test-plan-print.tsx` + `print-setup-panel.tsx` (paper, orientation, margins, scale,
  repeat header, signature boxes, page numbers, long rows, manual page breaks, device style) and
  print CSS in `app/globals.css`. Known limit: a rowSpan topic cell is not repeated after a page
  break.
- Settings: `features/settings/device-table-settings-card.tsx` (project default view and limits).

Colours (R5): `device-colors.ts` (`useDeviceColors()` reads the project's colours, `headerStyle`,
`bodyFill`), settings card `features/settings/device-colors-card.tsx` (+ `color-field.tsx`),
group name / header colour per type in `type-details-dialog.tsx`, colour per value in the Device
library page. Presets and the contrast limit come from `GET /options` (`colors`).

Known differences from the approved mockup (accepted by the owner): deep trees in D are a little denser, and the column header row of view C is a shade of the group colour (mockup #1B365D, here #20385D by default).

Choice lists and limits that used to be constants here (suite field and label limits, token expiry
choices, My work period lengths, step limits, token limit, notification/search sizes, poll
interval) now come from `useOptions()`; the web keeps only display text. Paged lists send no
`pageSize` and read it from the page the server returns.

## Suite default case template (A22)

`features/suites/default-template-field.tsx` (Text | Steps `SegmentedControl`, "new" badge, choices from `options.caseTemplates`) is used by the suite editor (Settings › Suites) and the New suite dialog. The case form starts a new case with `suite.defaultTemplate` (`toValues(…, defaultTemplate)`; Steps opens with one empty step). Template words: `CASE_TEMPLATE_LABELS` in `lib/labels.ts` (`Text|template`, `Steps|template`).

## Suite GUI test switch (C17)

`features/suites/gui-test-field.tsx` (checkbox "GUI test suite", next to the default template field) is used by the suite editor and the New suite dialog; `SuiteFormValues.isGuiTest`. `features/runs/run-case-panel.tsx` is the one place the Test run page picks its case panel from `run.suite.isGuiTest`. The older panel lives in `run-case-detail-legacy.tsx` (`RunCaseDetailLegacy`) and is kept for GUI-test suites; the other suites get the normal view `run-case-detail.tsx` (`RunCaseDetail`, chunk 3 of plan `docs/superpowers/plans/2026-12-16-run-page-normal-view.md`): `case-header.tsx` (id, type, code only when there is one, priority, "suite › section", copy link, title + "Saved result"), `case-info-bar.tsx` (one line: assignee, written by, estimate, last executed, tags), `case-more-row.tsx` + `case-more-model.ts` ("More" row, closed for every case, not drawn when the case has no owner of its own (only when different from the author), references, custom fields or case note; references that are http(s) addresses are links), `precondition-strip.tsx` (`aside` slot holds `reference-pictures.tsx`: thumbnail of the first picture, "Reference pictures (n)", "Click to enlarge" opening `picture-viewer.tsx`, a Dialog with previous/next and arrow keys that the later compare dialog can reuse; `use-reference-pictures.ts` reads `useAttachments(projectId, 'test_case', rc.testCaseId)` live and keeps `image/*` only; hidden when none or the case was deleted; no API change, readable by every project member), `text-case-blocks.tsx` (procedure and expected result of a text case). Chunk 4b: pictures are added on the library case Details tab by `features/cases/case-pictures.tsx` (`AttachmentsPanel entityType="test_case" imagesOnly`, shown under Precondition; testers and leads upload, the server asks for `comment` on a case; viewers/developers only look and the block is hidden when there are none). Everything below that (result form, evidence, linked defects, History/Comments/Other runs) is `run-case-body.tsx`, shared by both panels until chunk 5; props in `run-case-panel-props.ts`. Case texts of the normal view use `MultilineText rich` / `TextBlock rich` (`components/common/case-text.tsx`, parser `lib/case-text.ts`): http(s) links open in a new tab, lines that start with "- " are a check list (ticks are not saved). The case list and the 40/60 divider apply to GUI suites too.

Run page divider (chunk 2a): `features/runs/split-resizer.tsx` (`role=separator`, drag, arrows/Home/End) + `use-split-percent.ts` (pure `splitBounds`, `percentFromDrag`, `percentFromKey`, hook `useSplitPercent`) + `hooks/use-element-width.ts`. The list's share is a percent of the width the panes share; range, default and step come from `options.limits.runListPercent` (`RUN_LIST_PERCENT` in `packages/shared`), the case panel keeps at least `CASE_PANEL_MIN_PX` (480) in `run-page.tsx`. The width is set as CSS variables (`--run-list-fr`, `--run-case-fr`, `--run-handle`) on the work area; the divider is disabled until the options arrive and absent below 1200 px (Sheet). The chosen share is saved per user (chunk 2b): `use-save-split-percent.ts` sends `{ runListPercent }` through `useSavePreferences` (once when the pointer is released, key presses debounced 600 ms, a pending value is sent on unmount); `me.preferences.runListPercent` is only the starting value (`useSplitPercent({ saved })`), so the refreshed `me` after saving does not move the divider; null = the options default.

## Language (English / Thai) and page help

- English text is the key. In a component: `const t = useT();` then `t('Save')` or
  `t('Run {code} saved.', { code })`. Outside components (toasts, `confirmAction`, `confirmDelete`)
  the helpers translate for you (`notifySuccess('…')`, `translateNow('…', values)`); `EmptyState`,
  `ErrorAlert` and `PageHeader` translate their string props.
- Write whole sentences as one key with `{placeholders}`; do not glue sentence pieces. Keep a
  space next to inline elements with `{' '}` (the key is trimmed).
- Thai wording: `src/lib/i18n/th/*.ts` (one file per area, merged in `th/index.ts`), texts that stay
  English in `th/kept.ts`. `lib/i18n/th-coverage.test.ts` fails for a `t('…')` text, a
  `PageHeader` title or a toast without Thai. Stands page: own `stand-i18n.ts` + test.
- ⓘ help: `<PageHeader help="plans" …>`; content in `components/common/page-help-content.ts`
  (English + Thai, about / steps / note); the manual link comes from `MANUAL_URL`.
- Counted nouns: `pluralize(2, 'case')` gives `2 เคส` in Thai (noun list `th/nouns.ts`, one word for every
  count). Sentences that hold a count are one key with `{cases}`-style values (`th/counts.ts`).
  `pluralize()`, `translateNow()` and the label lists of `lib/labels.ts` read the language in use
  (`lib/i18n/current.ts`, set before the re-render), so a component that calls them must also use
  `useT()` (the coverage test checks). Import `*_LABELS` from `@/lib/labels`, not from `@tmt/shared`
  (the shared package stays English for the API and exports); Thai for them is in `th/labels.ts`.
  Verdict words of the controlled forms (PASS, NOT PASS, OK, NG …) stay English (`th/kept.ts`).
- API error messages: `errorMessage()` (toasts, `ErrorAlert`) shows the fixed messages and the "<thing> not found" / "<name> is already used" ones in Thai (`lib/i18n/api-errors.ts`, wording in `th/api-errors.ts`); a new API message needs its Thai there, others stay English. Messages read straight from `err.message` in a few forms stay English.
- Known limits: constants computed at import time from the
  label lists (for example a filter list built outside a component) keep the English words; CSV
  files use the words of the language in use.

## Run case: who wrote it

`run-case-detail-legacy.tsx` shows "Written by" (the library case's `createdBy`) and, when different, "Owner" (`RunCaseDetailDTO.caseCreatedBy` / `caseOwner`, read live from the library case; null for a deleted case), with a tooltip "Ask this person if the case is unclear" (owner's request 2026-12-09). The library case page already shows Owner and "Created … by".

## Reports "By build" and run defects

- `features/reports/build-matrix-tab.tsx` (+ `build-matrix-format.ts`): Reports tab `builds`. Builds are chosen in a `MultiSelect` (limit `options.limits.maxMatrixBuilds`), kept in the URL as `builds=3,5,8` (order = column order), optional `suite=`; data from `useBuildMatrix()` (`GET /reports/build-matrix`). Filters All / Changed / Regression / Fixed / Still failing, CSV export.
- `features/runs/run-defects-card.tsx`: fold under the run summary; defects linked to any result of the run (`useDefects` with `runId`); the fold state is remembered in localStorage.
- Timer (R5b): `features/runs/run-timer.ts` (`RunTimer`: run-wide `paused`, `running`, `away`; auto-pause at the last activity time after `options.timer.idleMinutes` of silence, 0 = off; `answerAway(count)` returns the away seconds; injectable clock) with `RunTimerContext`, `useRunTimer`, `useRunTimerState`; `run-timer-ui.tsx` (`RunTimerButton` "Pause all timers" / "Resume timers" in the run header, `AwayDialog` "Welcome back": counted away time goes to `waitingSec`, Escape = don't count). `result-form.tsx` starts the timer when a case with status `untested` is opened (a case that already has a result needs the manual Start); drafts keep `elapsedSec`, `waitingSec`, `timerStartedAt` (`drafts.ts`, `settleDraft` drops < 3 s of just looking); the timer alone does not make the form dirty. `run-time-card.tsx` (fold "Time of this run": totals + entries, remove by the author or `writePlans`), `features/time/log-time-dialog.tsx` (Log time: kind from `options.timer.entryKinds`, minutes, date, note; buttons in the My work Waiting card header and the run header), `features/time/time-totals.tsx`, `services/time-entries.ts`. Totals show on the run page, plan page and My work (no Time column in the Test runs list yet). Web tests: 1138.

## QR pages and stickers

- `components/common/qr-code.tsx` (SVG drawn from the `qrcode` library, no image, no network),
  `qr-sticker-sheet.tsx` (grid + Print button, chrome hidden with `no-print`),
  `hooks/use-public-url.ts` (`options.publicUrl ?? window.location.origin`).
- Stands page (R3b, board 4F): the Stands tab shows the board beside "Needs attention" (`stand-attention.tsx` + `stand-attention-model.ts`): open problems first, then open requests to technicians (everyone's), newest first, All / Problems / Requests; a problem opens its stand, a request opens the Requests tab on it (`?tab=requests&request=`). The Requests tab groups the requests by state (workflow order) and has "Find a stand or unit" (client-side over the loaded list); in the stand dialog the list stays flat and keeps its pills (under a state heading the pill is dropped). Below 640px the stand opens as a bottom sheet (`stand-detail.tsx`), wider as a dialog.
- Stands: `/stands/code/<code>` = `features/stands/stand-mobile-page.tsx` (one column: request,
  book, report a problem, open problems, requests with Accept/Done, recent changes; the code is
  URL-encoded because stand codes contain `/`), `/stands/stickers` = `stand-stickers-page.tsx`
  (one lab sticker to `/stands` + one per stand), problems in `stand-issues.tsx`.
- Devices: `/projects/<id>/devices/<deviceId>` = `device-mobile-page.tsx` (Take / Return),
  `/projects/<id>/devices/stickers` = `device-stickers-page.tsx`. Device pages are English only.

## Developer role and fixing teams (R4c)

Settings has a fourth tab "Fixing teams" (`features/settings/defect-teams-page.tsx`, `defect-team-form.tsx`; services in `services/defect-teams.ts`): each team has a lead and members (multi-select of the people who work on defects; the lead is added to the members; limit `limits.maxDefectTeamMembers`). Assigning goes through one dialog: the inspector's "Assign…" button (`features/defects/assign-dialog.tsx`, hidden from viewers) holds Fixing team and Assignee; choosing a team puts its lead in Assignee (`assigneeAfterTeam`), and the Assignee list (`components/common/assignee-select.tsx`, groups built by `features/defects/assignee-groups.ts`) shows the team's people first (lead on top), then "Others in the project", then Unassigned; viewers and managers are never listed (the current assignee stays listed). The defect form uses the same `AssigneeSelect` beside `FixingTeamSelect` (`pickTeam` puts the team lead in Assignee when it is empty or still the previous team's lead). The Defects page has a Fixing team filter (`?team=none,3`, `teamsOf` in `lib/url-lists.ts`, counts from `facets.team`, "No team" = `none`). The Developer role has an orange tone in `lib/status.ts`; the roles help lists it.

## Product catalog (rounds 1 to 6)

- Routes `/catalog` (`catalog-page.tsx`), `/catalog/functions` (`function-support-page.tsx`) and
  `/catalog/<id>` with `?tab=classes|status|server|history`, no tab = Functions (`model-page.tsx`) in `features/catalog`; services in `services/catalog.ts` (every mutation, also a
  refused one, refreshes `qk.catalog`). The pages belong to no project: the shell keeps the last
  opened project there (`project-scope.tsx`), and a person without a project starts on `/catalog`.
- Rights come from the server: `useCanEditCatalog()` reads `me.catalog.edit`. Never use
  `useProject().can()` here.
- Filters, sort, counts and history grouping are pure functions of `@tmt/shared`; the web keeps
  their state in the address (`use-catalog-url-state.ts`). Markets and gens to choose from are the
  values the models already use, plus what is typed in `AddValue`.
- 409 `CATALOG_CHANGED`: the form keeps its values and shows `ChangedNotice`. "Apply mine again"
  sends only the person's own changes on top of the newest record (`applyMine` in
  `model-form-model.ts`). A new catalog form must do the same.
- SW/EEPROM sets (round 2): `class-rows.tsx` + `set-cells.tsx` (tab), `record-set-dialog.tsx`,
  `correct-set-dialog.tsx` with `use-correct-set.ts`; values, checks and request bodies in
  `set-form-model.ts`, answers of the server in `use-set-save.ts`. The form value `base` is the
  period the person saw at opening; its id is the token of the 409, never a refetched one. A
  `CATALOG_SET_LABEL` takes the label over only for exactly the typed IDs and waits for a second
  press. A correction of a previous period uses the same dialog.
- An ID always goes with its place name (`PLACE_NAMES` in `set-text.ts`). Dates are `YYYY-MM-DD`
  texts; show them with `startText` / `periodText`, never through a UTC `Date`. The calendar of `DateInput` follows the language by itself.
- Errors about all four IDs sit on `IDS_ERROR_FIELD`; each ID and the start check it again (`deps`).
- `?ids=` (SW/EEPROM filter) uses `TextMenu`, applied with Enter or the button, which also closes it
  (`FilterField.menu` may be a function that gets `close`). `?tab=history&class=`
  shows one class (`routes.catalogClassHistory`).
- Server team: the administrator sets `isServerTeam` on the Users page (`user-forms.tsx`; pill in the
  Access column). It gives the right to the server features only; never with technician (422 `SERVER_TEAM_TECHNICIAN`).
- Declared spec (round 3a): values and control paths come from `/options`, their words and icons
  from `spec-texts.ts`; a function name is shown with `FunctionName` (English, Thai beside it in the
  Thai app). Services in `services/catalog-functions.ts`.
- Spec editing: `use-spec-edit.ts` + `spec-draft-model.ts`. The draft lives in `localStorage` per
  user and model, each cell with `seen`; `useLeaveGuard(active, { message, onBack })` asks before a link,
  Back/Forward (Navigation API) or a reload leaves it; every place gives its own true text, and a panel closes
  through `onBack`. The browser does not hold Back on a page nobody touched, nor a second Back in a row.
- The matrix (`function-matrix.tsx`) is a plain table with `role="grid"`, its own scroll box and
  one Tab stop (`use-grid-focus.ts`). Its cell panel is a popover without tooltips, so that the
  first Esc closes it.
  - Only the rows near the view are drawn (`useVirtualizer`); the row of the Tab stop and of the open
    panel always are. Tests must give `clientHeight` a value, else there are no rows.
  - `matrix-columns.ts` decides order, widths and pins (at most 60 % of the box is pinned),
    `matrix-rows.ts` the counts. Value filters and sort are in the URL (`values`, `sort`); row height,
    hidden and pinned columns are in `localStorage` (`use-matrix-view.ts`).
  - A link out of the matrix leaves its place in `history.state` (`matrix-place.ts`), so Back returns
    to the same cell. `/catalog/7?function=12` opens the Functions tab with that row marked.
- Manage lists: `server/server-features-tab.tsx`, `functions-list-tab.tsx` and `sizes-tab.tsx`, all with
  `list-history.tsx`. With only `editServerFeatures` the dialog has the first tab alone, and AC models has no button for it.
- Server features (round 6a) in `features/catalog/server`; right `useCanEditServerFeatures()`, services in
  `services/catalog-server.ts`.
  - The rules of `@tmt/shared` return codes; every word is made in `server-texts.ts`, the looks in `server-pill.tsx`.
    Give a rule only the values of its own model.
  - Edit panel: `server-edit-sheet.tsx` + `use-server-edit.ts` + `server-draft-model.ts`. The draft is in `localStorage`
    per user, model and feature, each value with the `updatedAt` seen. What went away meanwhile is worked out from the
    fresh data, not from the error. After a 409, Save stays off until Keep mine or Take theirs.
  - History: quick views in `history-views.ts`, words in `server-history-texts.ts`. History says what was stored
    ("On from 1.1.8"), never live or planned.
  - Function support (round 6b): `matrix-server.ts` works out every value once for all models; `matrix-columns.ts` has
    one layout for both kinds (a column has a `kind`; ids of server features start with `s`, those of functions are the
    bare number as browsers stored them). A cell opens `matrix-server-panel.tsx` (edit panel, or `server-read-sheet.tsx`
    for readers and for models without classes). The server columns follow only the filters Market and App version.
  - Several models: `server-models-sheet.tsx` + `use-server-plan.ts`. It works on what it read when it opened; a refresh
    behind it never replaces that. After a 409 Save waits for "Apply mine again", which renews the list.
  - AC models (round 6b): `models-server.ts` works out the column and the filter from the same counts, over all markets
    of a model. Rows are kept (`memo`), and `useRowsInSteps` draws the first ones of a long list before the rest.
- Excel import (round 3b): `/catalog/import` and `/catalog/imports` (`?import=<id>` = one of them) in
  `features/catalog/import`; services in `services/catalog-imports.ts`. `use-catalog-import.ts` holds
  the file, the preview and the answers. The server keeps no file: every preview and Confirm sends it
  again with the answers. The answers are also in `localStorage` per user, without the file, so a
  reload asks for the file again.
  - `import-questions.ts` says what is asked and what is still open; `import-answers.ts` holds the
    answers. Each answer keeps what the question looked like (`seen`): after a new preview (409, or
    another file) an answer to a changed question is dropped and counted, never sent.
  - A preselected answer (`suggestion`) is sent like a chosen one. A set label is sent only when a
    person chose it.
  - A long first import: `headers-card.tsx` folds preselected columns after the sixth (never an open
    or touched one), and the class table scrolls in its own box (`containerClassName` of `Table`).
  - Tests use the real `compareCatalogImport` as the server (`import/test-utils.tsx`).
- Reference class: badge and menu in `class-rows.tsx`, `reference-class-dialog.tsx`. Built in or
  option, remote control code and manual link: `model-facts.tsx` and `model-extra-fields.tsx`.
- Discontinued (market) and Retired (TMT housekeeping) are different: `MarketStatusPill` and
  `RetiredPill`. Thai in `lib/i18n/th/catalog.ts` (`New|market`, `Added|history` …).
- Ticked models of Function support (`use-model-selection.ts`, `matrix-selection-bar.tsx`): everybody
  who may read can tick and compare, only editors see Set app support and Edit spec, and
  people with `editServerFeatures` see Set server feature. Kept in `sessionStorage` per user id.
- Compare (round 4) in `features/catalog/compare`; no API route of its own, both pages read
  `useCatalogFunctionMatrix()`. The rules are in `@tmt/shared` (`groupByIndoorSw`, `compareSpecs`).
  - `/catalog/compare` (`compare-page.tsx`, `compare-units-*`): group and compare first, filter after,
    so that a filter never changes the count, the first unit or the function line of a group. Only the
    rows near the view are drawn; since 7c their height differs (waiting IDs, opened runs), so the
    virtualizer measures each one, and the saved scroll place also keeps the opened units.
  - `/catalog/compare/functions?sw=` or `?models=` (`compare-functions-*`): one column per unit or per
    model; with many, only the columns near the view and the one with the focus are drawn.
  - Its last group "From server" (round 6b): `compare-server-model.ts` (rules in `@tmt/shared`), `compare-server-rows.tsx`.
    `?version=` is the app version; the page itself chooses one when it is missing, retired or unknown. The counts and
    the last lines are about the functions only. Find a cell by the place of its column, never by its place on screen.
  - The words Same, Different, Not recorded, Cannot be compared: `compare-word.tsx`. What is not
    known is never the same. Link with `routes.catalogCompare` and `routes.catalogCompareFunctions`.
- Change to Final (round 4) in `features/catalog/change-points`: `use-set-dialogs.tsx` (menu items and
  dialogs of a set, also a previous one), `review-dialog.tsx` + `use-review.ts` (Change to Final and
  Edit change points are one form with two modes), `reopen-dialog.tsx` (Back to Develop),
  `set-review.tsx` (opened class). Pure rules in `review-form.ts`, words in `review-texts.ts`.
  - A dialog decides on the set as it was at opening (`useSetAsSeen`); its `updatedAt` and classes are
    sent. After a 409 `rebaseReview` puts the typed points on the newest set. It sends at once only
    when label, classes and "nothing changed" still fit, else the person looks and presses again.
  - `finalisedAt` alone tells that a set was reviewed; with no points it means "nothing changed".
  - History: one saved change has a row per class; `reviewOf` draws them once.
  - `/catalog?lists=functions` opens Manage lists (link of the function picker, new tab).
- Bulk spec edit: tick models, then
  `bulk-spec-sheet.tsx` (values, check, conflict) with the state in `use-bulk-spec.ts` and the
  pure rules in `bulk-spec-model.ts`. What the person saw is a snapshot taken when the panel
  opens; a refetch never renews it (only a conflict does), it only says which models are gone.
- Tables with a header that stays in view: `Table stickyHead` (`common/use-sticky-head.ts`).
  Custom fields of the case table move under the title when they do not fit
  (`features/cases/use-fields-fit.ts`).

- App support plan (round 5b): `/catalog/app-support` in `app-support/board`. The columns, their
  order and every count come from `appBoard` and `appBoardViewCounts` of `@tmt/shared`; the web only
  draws them. `q`, `view`, `market`, `status`, `gen` are in the address; Market, Market status and Gen
  are the same fields as on AC models (`trait-filter-fields.tsx`).
  - One box scrolls both ways (`app-board.tsx`), heads stay on top, Not set stays at the right from
    `md`. A pinned board column needs `data-board-column`, `data-pin` and is known to `ScrollEdges`.
  - Cards are memoised: give `AppBoardCard` only values and the one stable `BoardActions` object. 301
    models, 1440 px, production build, 2026-12-28: a quick view took 62 ms (longest 83), a search 51
    (62), a filter 25 (37), Show all 71 (99), a tick 11 (17).
  - Ticks: `useModelSelection(all, shown, 'appBoard')`, apart from those of Function support; the bar
    is `ModelSelectionBar` for both.
  - Several models: `SetAppSupportButton` (off above `maxAppSupportModels`) opens
    `AppPlanModelsSheet`, which needs only the ids and codes (`chosen`) and reads the models itself. It shows the effect
    on each model first; after a 409 "Apply mine again" renews that list and waits for Save. Models
    that are gone or retired meanwhile are left out by name. The fields are `app-plan-fields.tsx`,
    shared with the panel of one model.
  - `useConfirmSupport()` takes a list. After a 409 the question becomes a notice with what changed
    (`confirmAction({ notice: true })`: one button, no Cancel).
- App support elsewhere (round 5b): AC models has the column (`AppSupportPill`), the filter `?app=` (the
  statuses of `/options` plus `CATALOG_APP_NOT_SET`) and the summary strip `catalog-summary.tsx`. The strip
  counts everything in use (`catalogModelTotals`), so a press takes the place of all other filters
  (`showOnly` of `use-catalog-url-state.ts`) and an App support number is the number of models in the list. "With some" and "with none" count classes; they open the models that miss an ID. A
  new filter goes into `NO_FILTERS` there and into `isFilteringCatalog`.
  - Names of the four places: `APP_CHOICE_TEXTS` in `app-support-texts.ts`, for filter, strip and board.
  - The table needs 940 px and fits 1280 px beside the menu, also with "1.0 is out, confirm support"; check
    English when a column changes. 302 models, 1440 px, production build, 2026-12-28: a press in the strip
    38 ms (longest 57), the filter on 52 (58) and off 132 (136), a quick view 55 (66, the rows stayed the same), Clear all 145 (168).

## Requests to change model data (round 7a)

- `/catalog/approvals` in `features/catalog/approvals`: views `waiting|decided|mine` in the address, a
  tester opens on My proposals. `?proposal=<id>` opens a request (link of the notifications, of Review
  on the Classes tab); it stands above the list when the list does not hold it. Services:
  `services/catalog-proposals.ts`; a mutation also refreshes `qk.catalog`.
- Rights from the server: `useCanProposeCatalog()` (`me.catalog.propose`) sends, `useCanEditCatalog()`
  decides. The menu count is asked only for those who decide.
- "If you approve" comes from `proposalEffect` of `@tmt/shared`, the rule the API decides with. Do not
  work out the effect in the web. After a 409 `use-decision.ts` takes the newest record, keeps what was
  typed and waits for a second press; when somebody else decided first, the result says that the own
  decision was not saved.
- When a correction would change something else than the request beside it shows (the record was corrected
  meanwhile, or the approver typed other IDs), "If you approve" lists the real before and after
  (`approval-effect.tsx`). "Apply mine again" of the tester follows the new record for IDs nobody touched
  (`proposalOnTop`).
- Notifications (`NotificationItem`) are links, not `router.push`: so a page with typed work asks first.
- `features/catalog/propose` = the dialog of a tester (Classes tab). An empty field means "not read". The
  run list searches on the server (`ComboboxSelect` with `onSearch`).
- Requests that wait stand under their class (`class-waiting-row.tsx`); an editor who records the same
  class is asked first (`waiting-question.tsx`). Delete a class or model only by `canDelete`.
- `senderHidden` means person, note and reason are hidden, not missing: say so
  (`senderText`, `historyPerson`, `proposalReason`, `ProposalAnswer`), never "Unknown" or a dash.
- A table cell that holds a checkbox loses its right padding (`components/ui/table.tsx`); a cell with a
  form in it needs `px-4!`.

## Focus after a dialog

- `components/ui/restore-focus.tsx` gives the focus back for every Dialog, AlertDialog and Sheet: to
  the opener, for a menu item to the button of its menu, and to `<main>` when the opener is gone.
  Do not add `onCloseAutoFocus` in features for this.

## Pending here

- Manuals and slides already mention "Other work" (B16 done). Stands: request kind `other` (free title, stand optional) is in `stand-forms.tsx`, `stand-requests.tsx`, `stand-history.tsx`.
- For screenshots: `next build` then `next start -p 3000`, API on 4000; demo login `demo.lead`
  (password printed by the seed or `SEED_USER_PASSWORD`). Chromium + Playwright work well.

- Team page (redesign part B, 2026-12-29, contract `docs/superpowers/plans/2026-12-29-team-page.md`; it replaces the R5c chip and View options): reads `services/team.ts` (`useTeamTopics`, `useTeamRuns` paged with "Show more", `useTeamLoad`; keys under `['team', projectId]`, which `useRefreshAfterHandout` invalidates). The address is read and written only by `features/team/team-url.ts` (`release` active|all|none|id, `view`, `q`, `person`, `topic`, `suite`, `state`, `build`, `due`, `nodue`; old `?show=` still read). Not narrowed = topics and sub topics fold and a sub topic asks for its unfinished runs (done runs only when "N runs done" is opened); narrowed = one paged `sort=group` request placed under its topics. Open groups: `use-team-open.ts` (sessionStorage). Topic and filter menus take their choices from the unfiltered read. Column layout is by the list's own width (`team-grid.ts`, container queries; one element per cell). People panel `people-panel.tsx`; the card around the list must not be `overflow-hidden` (sticky titles). `team-page.tsx` only checks the permission, `team-board.tsx` is the board.
- Team page, handing out (part C): ticks `picks.ts` + `use-ticks.ts` (a group box asks `GET team/selection`; only runs without a tester until "Include"); panel `assign-panel/` gets runs and people as props and holds no Team state; before → after `preview.ts`; sending in parts of `options.team.assignMaxRuns` `send.ts`; results, Undo, retry and the rows kept for the view `use-handouts.ts` + `held.ts` (all end when the view key changes); presses and focus `use-hand-actions.ts`; tree grid keys `use-tree-keys.ts` (`data-row`, `data-fold`, `data-tick`); rows reach them through `hand-context.tsx`. Beside the list from `xl`, else `hand-bar.tsx` with a Sheet. By person `?by=people[&person=]`: `people-table.tsx`, `person-view.tsx`. A new message of the assign API needs a mark in `run-row.tsx` `OUTCOMES`.

## Owner's picks of 2026-12-08

- Test plans, Devices and Sessions show no project name under the title; Test plans has no "+ Filter" (`FilterBar` `addable={false}`; a `?release=` link still shows its chip).
- Dates: `lib/date-format.ts` `formatLocalDate(date, 'date' | 'dateTime' | 'dayMonth' | 'monthYear' | 'weekdayDate', locale?)` — English `Dec 16, 2026`, Thai `16 ธ.ค. 2026` (A.D. year). `formatDate`/`formatDateTime` use it; `formatShortDate` leaves the current year out (Team, My topics, Waiting due dates). My work's copied summary stays English (`periodTitle(..., 'en')`).
- `TopicTree` is one grouped table (board "Team"): topic header rows fold; suite and run rows share the `GRID` (name, tester, due, results, untested, state with the action beside it); a run still opens into its sections. Row shades follow the board (owner's 4A, 2026-12-08): topic `bg-secondary` #eef0f4, suite `bg-muted` #f7f8fa, run white; progress bars on the topic and run rows only (5A). Since the Team redesign only My work draws it (the `action` prop has no user now).
- My work: `features/my-work/activity-stats.tsx` (`ActivityStats`) replaces the three big tiles with one compact strip.
- Reports › Release summary (first, default tab; `features/reports/release-summary-*.tsx`, `release-gate-panel.tsx`, `release-defects-chart.tsx`, `release-source-card.tsx`, `release-build-table.tsx`, pure helpers `release-summary-format.ts`): own toolbar (Release, Builds, Not counted from `values.defectStatuses`, Print / PDF via `window.print`, Excel via `downloadReleaseSummary`); URL params `release`, `builds`, `exclude` (`none` = count all). Gate criteria come from `ProjectDTO.releaseGate`, edited in `features/settings/release-gate-settings-card.tsx` (anchor `#release-gate`).

Team page step 1 (2026-12-28, PENDING A37; a refused `?release=` shows `features/topics/release-gone.tsx` on Team and My work, ids from the URL go through `toId`): `features/topics/topic-tree.tsx` (My work; cells in `topic-cells.tsx`, opened run in `run-sections.tsx`) always shows the real tester; in a person's list `counts` are labelled "Their cases" / "Your cases" (`own`) above "All cases" (`runCounts`), while state, due date and overdue are those of the whole run. Untested has its own column; the columns need 948 px and fit 1280 px beside the menu, so check Thai when one changes. `components/common/cut-text.tsx` (`CutText`): one line of text whose tooltip opens on hover and keyboard focus, only when it is really cut. `WorkloadTable` (`features/reports/workload.tsx`) is the dashboard's short table only.

## Earlier tests (round 7c)

- `services/catalog-tests.ts` (`GET /catalog/compare`, `GET /catalog/models/:id/runs`), read again
  whenever the place opens: a result changes them without a change of the catalog.
- Compare: `compare-tests-*`. The groups still come from the matrix; the tests only add to it. While
  they load or fail nothing is called "Not tested yet", also not by the quick view or its count. When
  a set was saved between the two answers, both are read again once.
- A waiting ID is shown below the recorded one and never groups, filters or compares.
- Model page: `model-runs-button.tsx` / `model-runs-sheet.tsx` (every run that names a class) and
  `tested-in.tsx` (only the runs that count as a test).
- AC models: `waiting` per model gives the strip block, the pill and the quick view `waiting`, which
  also lists a retired model with a request, so that the number is that of the menu.

## The unit of a run (round 7b)

- `features/runs/unit/`; server state `services/run-unit.ts`. The run page shows it in the Environment
  row (`RunEnvironment`): the closed row has class, label and state, the open one the box.
- What a save does comes from `runUnitPlan` of `@tmt/shared` (through `unit-model.ts`), the function
  the API runs. Do not decide it again: `link`, `join`, `request`, `ask`, `set_differs`.
- One form (`use-unit-form.ts`, `unit-fields.tsx`) for the run page and the new run form. It never
  chooses an answer for the tester: "What happened?" and Develop or Final start empty.
- `[data-unit-box]` and `[data-unit-editor]` keep the keys of the run page (1, 2, 3, J, K, Ctrl+Enter)
  away. After Save or Cancel the focus goes to the box, never to the page.
- The focus must not leave the box when its own buttons go away (`use-box-focus.ts`, `closeEditor` in `run-environment.tsx`); also after a question or a dialog of the box.
- Texts say what is linked, never that function or server results count (round 8).
- Runs in a sentence: `runNamesText` or `<RunNames>` (`features/catalog/run-names.tsx`); three names,
  then "and n more". A run whose `place` is null has no link and no word about its plan.
- A set that only runs still have has no period: use `UsedSet` (`features/catalog/used-set.ts`), whose
  `id` is null then, in the correction dialogs.

Safe saving of results (2026-12-28, contract `docs/superpowers/plans/2026-12-29-approved-fixes.md` part 2): a result is saved through `features/runs/unsent/` only. `OutboxProvider` (inside `RequireAuth`) holds the signed-in person's queue (`outbox.ts`, `unsent-storage.ts`, localStorage `tmt:unsent:<userId>:<runCaseId>`); an entry is removed only after the server answered, each save keeps its `clientKey`, and `lastResultId` says what the person had seen (409 `RESULT_CHANGED` = `conflict-dialog.tsx`). Never write the run-case cache before the answer, and test the queue with `renderWithProviders` (it includes the provider). Drafts are per person (`tmt:run-drafts:<userId>:<runId>`). Run page keys are in `use-run-keys.ts`: read `event.code` for letters (Thai layout), and keys pressed before the chosen case is on screen are held for it.

Run page frame (part B, 2026-12-29, contract `docs/superpowers/plans/2026-12-29-run-page.md`): `features/runs/frame/`. At 1200 px and up the page is a fixed grid (head and strip, list and case, bar) and has no scroll bar. The result bar is a grid row: the case panel portals it into the slot with `InBar` (`bar-context.tsx`); without a case the page draws `PageBar` (read only, judgement, messages). One message at a time (`message-line.tsx`, the rest behind "+n"), with Undo beside it (`undo-offer.tsx`). The conflict window is mounted once, by `ConflictHost`. `side-panel.tsx` holds the tabs Cases, Unit, Time, Defects (the case list stays mounted under the others); page keys are off inside `data-run-side`. `next untested` is `nextUntested` in `run-cases.ts`. Pinned environment values come from `pinnedEnv` of `@tmt/shared` with the suite's `envPins` and `options.limits.maxEnvPins`. In tests, the tabs of the case panel and of the left panel have the same names: use `findCaseTab` / `panelTab` of `run-test-setup.tsx`.

Focus view and phone (part C, same contract): both are layouts of the same mounted tree, never a dialog or a second case panel (a remount loses the form). `?focus=1` counts only at `WIDE_QUERY` (`frame/screens.ts`); Esc goes one level per press (menus and dialogs, unit editor, text field, left panel, view) through `use-run-keys.ts`. `PHONE_QUERY` (under 768 px): `phone-head.tsx`, the left panel over the case, `phone-results.tsx`, and the 40 px targets rule in `globals.css` (`[data-run-phone]`). In tests use `phoneScreen()` of `run-test-setup.tsx`.
