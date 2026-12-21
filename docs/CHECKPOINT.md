# Checkpoint (rolling; overwrite at every milestone)

Read this first when resuming; it replaces re-reading the long chat. Longer notes: `PENDING.md`, `docs/handoff-2026-12-17.md`.

Updated: 2026-12-21. Branch: `panupong/test-management` (never push `main`; merge to `main` only when the owner says so).

## Done and pushed

- Run page normal view for non-GUI suites: chunks 0-6, unsaved strip, 5 tabs, evidence, theme tokens.
- A3a steps table (Mark all OK, step keys), A3b pictures/videos tied to a step (`attachments.step_index`).
- Polish (2026-12-21): compact 64 px step thumbnails, attach hint without wrapping, steps header on one row, NG note required in the API for manual saves (422 `STEP_NOTE_REQUIRED`; not for import, bulk, automation).
- F3a web: Log defect button on NG steps (`step-row.tsx`), `create-defect-dialog.tsx` (shared by the case-level and step dialogs), `stepDefectPrefill`, `defect-copy-picker.tsx` + `defect-copy-files.ts` (ticks, Add file, paste; limit from `useOptions`). Form stays one column.
- F3a API: defect from an NG step (`stepIndex`, `copyAttachmentIds`), source step on `defect_links`, `attachments.role`, files copied with their own stored file; migration `20261221000000_defect_from_step`; limit `maxDefectCopyAttachments` in `/options`.
- Spec library design (A28) decided with the owner; draft mockups in `docs/mockups/drafts/spec-library/`; no code yet.
- Tests at last green: shared 216, API unit 757, API e2e 454, web 1579 (F3b and Reports basis labels added; UI review batches 1 and 2 added; F3a polish: failing-step renderer `features/defects/failing-step*.ts(x)` for reuse in F3b, Tip line, picker thumbnails, keep/remove prompt for files added in the dialog, Thai API errors BAD_STEP/BAD_ATTACHMENT/FILE_MISSING, recovery from a lost file).

## In progress

Product catalog: plan (`docs/superpowers/plans/2026-12-21-model-catalog.md`), ADR-011 and mockups v4 (`docs/mockups/drafts/product-catalog-v4/`, 14 screens TH/EN) are done and pushed. Waiting for the owner to approve the mockups and answer the plan's section 15 (defaults apply if no objection). After approval: move the PNGs to `docs/mockups/approved-queue/`, then build round 1 of the plan (rights, history, models and classes, menu). No code yet. The design review (`REVIEW.md` in the same folder) found 4 critical and 26 major points, and the owner answered the open questions on 2026-12-21 (PENDING A36), so mockup v4.1 and the matching plan update are being made; round 1 of the build comes after that. Design for choosing units and leaving out tested ones: `docs/superpowers/specs/2026-12-21-choose-units-to-test-design.md` (approved 2026-12-21); plan and ADR-011 are updated from it (21 tables, build rounds 0 to 9, 16 open points with defaults in section 15). Mockups v4.1 are being drawn; the shared parts are ready.

## Next

1. ~~F3b~~ (done, see above): defect page shows "Expected screen vs Actual screen" (attachment `role`), the failing step highlighted in the steps, a "Found in run" card with "Open this step in the run" (uses `sourceStepIndex`). Mockup `docs/mockups/approved-queue/A23-F3-defect-detail-EN.png`.
2. F4 root cause + modify point (PENDING A24), F2 compare dialog, expanded view v7, text/API case views (A25), environment display (A27), item 8 (R7).
3. Spec library phases 1-2 (no pilot deadline any more) after the owner sends the model-capabilities Excel and approves the plan.

## Waiting for the owner

- Merge `panupong/test-management` into `main`? (not asked yet to do it)
- Excel or picture of the model capabilities (modes, special modes), fictional model names.
- F3a and F3b are done; owner should look at the F3b screens (remaining differences are in PENDING A33).
- Manuals/slides outside the repo need the new Run page text and screenshots by hand.

Group A: A7 install B8-B11 on hold (the pilot was cancelled by the owner on 2026-12-21, no new date); A12 on hold; A13 later; A15 later.

## Working rules for checkpoints

After each finished piece (or when little budget is left) commit, push and rewrite this file so the next session does not re-read the chat.

- UI review batch 1 (A29): steps table fits 1280/1024 px, Thai root causes (t() bypass, tab/breadcrumb arrays, aria-labels, ~250 keys in `th/accessibility.ts`), skip link, focus returns after Esc (`components/ui/restore-focus.tsx`), step-button contrast, role=listitem wrappers. Left open: info box still 2 lines at 1280, Thai Esc focus not checked, X-TH-03/09 and some pass-through aria-labels, axe leftovers (Run 4 label + nested-interactive, Defects colour-contrast).
- 2026-12-21: model catalog plan (spec library phase 1a) proposed in `docs/superpowers/plans/2026-12-21-model-catalog.md`; waiting for the owner to approve the order (mockups, UI batch 2, phase 1a, freeze 28 Dec, merge decision) before any code.
- 2026-12-21: the owner cancelled the pilot for now. No 2027-01-04 deadline and no 28 Dec freeze; the order of the next work is open (see PENDING A32). The merge into `main` is still the owner's call.
- 2026-12-21 UI review batch 2 done (30 findings in pilot pages): runs list empty-filter state with Clear filters; Log defect blocked until an NG step has a note; Stuck defects default sort oldest + group by assignee; no age chip on Closed/Rejected; compact workflow line fits; every `Table` wrapped in `ScrollEdges`; Reports tab strip scrolls the active tab into view; plan progress reads "N of M cases tested"; case Delete moved into a menu; stands tab strip fits 390 px; dialog close button 40 px everywhere; session notes filter + search; Thai sweep (new `lib/i18n/th/thai-pages.ts`, form errors translated through `FormMessage`). Leftovers: Blocked step without note still adds a bare line; Thai 'All cases' became 'ทุกเคส' and gate uses 'วิกฤต' (owner to confirm); device table, dashboard and print setup not re-checked in the real app. Next: Reports basis labels (A31 2A), then model catalog mockups.
