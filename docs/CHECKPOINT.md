# Checkpoint (rolling; overwrite at every milestone)

Read this first when resuming; it replaces re-reading the long chat. Longer notes: `PENDING.md`, `docs/handoff-2026-12-17.md`.

Updated: 2026-12-28. Branch: `panupong/test-management` (never push `main`; merge to `main` only when the owner says so).

## Done and pushed

- Run page normal view for non-GUI suites: chunks 0-6, unsaved strip, 5 tabs, evidence, theme tokens.
- A3a steps table (Mark all OK, step keys), A3b pictures/videos tied to a step (`attachments.step_index`).
- Polish (2026-12-21): compact 64 px step thumbnails, attach hint without wrapping, steps header on one row, NG note required in the API for manual saves (422 `STEP_NOTE_REQUIRED`; not for import, bulk, automation).
- F3a web: Log defect button on NG steps (`step-row.tsx`), `create-defect-dialog.tsx` (shared by the case-level and step dialogs), `stepDefectPrefill`, `defect-copy-picker.tsx` + `defect-copy-files.ts` (ticks, Add file, paste; limit from `useOptions`). Form stays one column.
- F3a API: defect from an NG step (`stepIndex`, `copyAttachmentIds`), source step on `defect_links`, `attachments.role`, files copied with their own stored file; migration `20261221000000_defect_from_step`; limit `maxDefectCopyAttachments` in `/options`.
- Spec library design (A28) decided with the owner; draft mockups in `docs/mockups/drafts/spec-library/`; no code yet.
- Tests at last green: shared 216, API unit 757, API e2e 454, web 1579 (F3b and Reports basis labels added; UI review batches 1 and 2 added; F3a polish: failing-step renderer `features/defects/failing-step*.ts(x)` for reuse in F3b, Tip line, picker thumbnails, keep/remove prompt for files added in the dialog, Thai API errors BAD_STEP/BAD_ATTACHMENT/FILE_MISSING, recovery from a lost file).

- Dashboard and chart review (2026-12-22, PENDING B23): colours and forms fixed where they misled, rules in `docs/conventions.md` (Charts).
- Function support design A (2026-12-22, PENDING B24): compact virtual rows, heading menu (filter, sort, pin, hide, counts), View menu, link to the function, exact Back position, Excel export `GET /catalog/function-matrix/export.xlsx`; user-chosen pins on Test runs and Test cases, which now fit at 1280 px. Tests: shared 496, API unit 878, e2e 635, web 1845, excel 176.
- Bulk spec edit and three table fixes (2026-12-23, PENDING B24): `PUT /catalog/specs` (all or nothing, stale cells per model), the panel on Function support, sticky header of Test runs and Test cases (`Table stickyHead`), custom fields under the title when columns do not fit, lighter edge shadow. Contract `docs/superpowers/plans/2026-12-22-catalog-bulk-spec-edit.md`. Tests: shared 496, API unit 883, e2e 642, web 1870, database 29, excel 176.

- Case list layout A, column widths, suite box width, Back asks first (2026-12-23, PENDING B24): contract `docs/superpowers/plans/2026-12-23-case-list-layout.md`. Web 1924 tests; API not changed.

## In progress

Product catalog: **mockups v4.1 are drawn, checked and pushed (2026-12-22)** in `docs/mockups/approved-queue/product-catalog-v4.1/` (41 pictures, TH/EN, list in its README). Open points 16-20 of the plan were decided on 2026-12-22 (all as the default). **The owner approved the pictures on 2026-12-22.** Plan `docs/superpowers/plans/2026-12-21-model-catalog.md`, ADR-011 and the approved design `docs/superpowers/specs/2026-12-21-choose-units-to-test-design.md` match the pictures. **Round 1 is built and checked (2026-12-22)** from `docs/superpowers/plans/2026-12-22-catalog-round-1.md`: `/catalog`, `/catalog/[modelId]`, Manage lists, history, rights, and the Server team flag on the Users page (moved here from round 6 because the owner approved it in round 1; it gives no right until round 6). **Round 2 is built and checked (2026-12-22)** from `docs/superpowers/plans/2026-12-22-catalog-round-2.md`: SW/EEPROM sets per class with periods, record and correct (IDs or start date, with a reason), SW/EEPROM filter and IDs missing on the list, history with reasons; migration `20261223000000_catalog_configurations` (needs the extension `btree_gist`). **Round 3a is built and checked (2026-12-22)** from `docs/superpowers/plans/2026-12-22-catalog-round-3.md`: functions list with merge, declared spec per model (Functions tab, Edit spec), `/catalog/functions` matrix; migration `20261224000000_catalog_functions`; limits left in PENDING B21. **Round 3b is built and checked (2026-12-22)**, so round 3 is complete: reference class, `/catalog/import` (Upload, Check, Done), `/catalog/imports`; reader `packages/excel/src/import/catalog/`, comparison `packages/shared/src/logic/catalog/import/`, API `catalog-import*.ts`; migrations `20261225000000_catalog_imports` and `20261225010000_catalog_header_ignored_empty` (a column ignored while empty is asked again when it gets marks); clean clone, build, migrate and seed checked; only made-up workbooks were tried; limits and one owner question in PENDING B22. Tests: shared 485, database 29, excel 171, API unit 875, e2e 630, web 1794. Round 4 is done too, see Next.

## Next

1. Product catalog round 4 (Compare SW/EEPROM, Compare functions, Change to Final with change points): the contract is written, `docs/superpowers/plans/2026-12-23-catalog-round-4.md`. 4a (Compare) and 4b (Change to Final, Edit change points, Back to Develop, history) are built, checked and pushed (2026-12-23); limits and one owner question in PENDING B25. Tests: shared 553, database 30, excel 176, API unit 915, e2e 674 (whole suite), web 2027. Then, 2026-12-24 (owner's answers): IDs recorded again after a correction start as new (PENDING B25); six forms ask before typed work is lost (`hooks/use-close-guard.ts`, PENDING B26). Tests: shared 558, database 30, excel 176, API unit 918, e2e 696 (whole suite), web 2131. **Round 5** (app support plan): contract `docs/superpowers/plans/2026-12-24-catalog-round-5.md`; 5a (2026-12-27) and 5b (2026-12-28) are done. Then rounds 6 to 9.
2. Approved, not built: F4 root cause + modify point (PENDING A24), F2 compare dialog, expanded view v7, stand photo attach (A31), spec library phase 1 (A28). Undecided: A25, A26, A27.

## Resume here (2026-12-27)

The cloud container was replaced on 2026-12-27. **Work that was not pushed is gone**; everything below marked LOST has to be built again.

1. The UX review of the Test runs menu is finished (`docs/superpowers/specs/2026-12-27-test-runs-review/report.md`); it waits for the owner (PENDING A38). No code before that.
2. DONE 2026-12-27 (`878adb2` to the latest `wip:` commit, reviewed): 5a is complete. (a) a changed planned date of an app version needs a reason (`appVersionEditNeedsReason`, API 422 `CATALOG_REASON_REQUIRED`); (b) exact role sets `manageReleases` = manager + lead, `manageBuilds` = tester + manager + lead, managers get the release reminders; (c) App versions dialog (`features/catalog/app-support/app-versions-dialog.tsx`); (d) release date on the App support card. A deploy needs `pnpm db:deploy` (`20261228000000_attachment_original_by`). Checked in the real browser on 2026-12-27 (TH/EN, 1280 and 1440, as lead, manager, tester and viewer; developer on the Defect page); five small fixes, web 2276 tests.
3. DONE 2026-12-28 (`49e0c52` to the latest `wip:` commit, reviewed): Team page step 1 of `docs/superpowers/specs/2026-12-24-team-page-review.md` plus the sortable column Test runs per person. No migration; new optional env `DATE_YEARS_AHEAD` (default 10). Numbers of Load, filter, rows and Test runs checked against SQL, screens in the browser (TH/EN, 1280 and 1440, 16 and 320 runs, keyboard). Final gate 2026-12-28 on `c478951`, all green: typecheck, lint 0 errors, format; shared 653, database 31, excel 176, API unit 955, e2e 818 (whole suite), web 2302. Not in step 1 and still open: after handing out a run under Unassigned the keyboard focus goes to the top of the page (review Minor 11); the filter bar takes two lines when a person is picked. One question for the owner in PENDING A37 (overdue runs of completed plans).
4. DONE 2026-12-27: Defect page (A33: comment box for developers, whole picture in thumbnails, true uploader, star on Title), timeline look 1 (colour bar), history row when a correction drops the old label and points (B25). Pictures of the Defect page were sent to the owner; his verdict is open.
5. DONE and reviewed 2026-12-28: product catalog round 5b (contract `docs/superpowers/plans/2026-12-24-catalog-round-5.md`, section 5b): board App support plan with confirm, panel for several models (also from Function support), AC models (column, filter, strip), help and docs. Tests: shared 673, database 31, excel 176, API unit 955, e2e 823 (whole suite), web 2348. Checked in the real browser the same day (TH/EN, 1280x720 and 1440x900, lead, manager, tester and viewer, keyboard, two people, 300 models: every filter and quick view under 200 ms, numbers at acceptance 23); one fix: the focus is kept in the menu + Filter, after Clear all and after Clear selection. Left: pictures for the owner, the manuals. Then rounds 6 to 9, not started. **Waiting for the owner, do not build:** Team page steps 2 to 4 (looks at mockup T1..T6 again, A37), Release summary A or B (undecided, A26), verdict on the Defect page (send pictures after the fixes, A33).

5a is pushed (`445b295` API, `c71f828` web; all tests green: shared 646, API unit 945, e2e 764, web 2198). Team page: layout A chosen (PENDING A37).

Owner's answers 2026-12-24, in the code and the contract since 2026-12-27: the App versions dialog is approved (`v41-4c-app-versions`); a new planned date of a version REQUIRES a reason; a project manager may also edit a release, app version and the other fields and may create and delete releases too (all of `manageReleases`; it is rank-based and a manager ranks below a tester, so use an exact role check); names with a build like `1.1.7(2.0.0)` maybe later.

## Waiting for the owner

- Try the real Excel file in `/catalog/import`: first only up to the Check step (nothing is saved there), then Confirm after a backup or on a test database.
- Look at the bulk spec edit and the three table fixes in the app.
- Verdict on the screens of rounds 1 to 4 and on the new Defect page (A33).
- Merge `panupong/test-management` into `main`: the owner said not yet (2026-12-22).
- Manuals/slides outside the repo need the new pages by hand.

Group A: A7 install B8-B11 on hold (the pilot was cancelled by the owner on 2026-12-21, no new date); A12 on hold; A13 later; A15 later.

## Working rules for checkpoints

After each finished piece (or when little budget is left) commit, push and rewrite this file so the next session does not re-read the chat.

Owner's rule of 2026-12-27: a usage limit can stop the work at any moment and the container can be replaced, so **unpushed work counts as lost**. Commit and push every part as soon as it type-checks, before the next part starts (message prefix `wip:` when tests or review are still open), on `panupong/test-management` only. Keep "Resume here" true at each step. After a limit resets, read "Resume here" and go on without asking.

- UI review batch 1 (A29): steps table fits 1280/1024 px, Thai root causes (t() bypass, tab/breadcrumb arrays, aria-labels, ~250 keys in `th/accessibility.ts`), skip link, focus returns after Esc (`components/ui/restore-focus.tsx`), step-button contrast, role=listitem wrappers. Left open: info box still 2 lines at 1280, Thai Esc focus not checked, X-TH-03/09 and some pass-through aria-labels, axe leftovers (Run 4 label + nested-interactive, Defects colour-contrast).
- 2026-12-21: model catalog plan (spec library phase 1a) proposed in `docs/superpowers/plans/2026-12-21-model-catalog.md`; waiting for the owner to approve the order (mockups, UI batch 2, phase 1a, freeze 28 Dec, merge decision) before any code.
- 2026-12-21: the owner cancelled the pilot for now. No 2027-01-04 deadline and no 28 Dec freeze; the order of the next work is open (see PENDING A32). The merge into `main` is still the owner's call.
- 2026-12-21 UI review batch 2 done (30 findings in pilot pages): runs list empty-filter state with Clear filters; Log defect blocked until an NG step has a note; Stuck defects default sort oldest + group by assignee; no age chip on Closed/Rejected; compact workflow line fits; every `Table` wrapped in `ScrollEdges`; Reports tab strip scrolls the active tab into view; plan progress reads "N of M cases tested"; case Delete moved into a menu; stands tab strip fits 390 px; dialog close button 40 px everywhere; session notes filter + search; Thai sweep (new `lib/i18n/th/thai-pages.ts`, form errors translated through `FormMessage`). Leftovers: Blocked step without note still adds a bare line; Thai 'All cases' became 'ทุกเคส' and gate uses 'วิกฤต' (owner to confirm); device table, dashboard and print setup not re-checked in the real app. Next: Reports basis labels (A31 2A), then model catalog mockups.
