# Checkpoint (rolling; overwrite at every milestone)

Read this first when resuming; it replaces re-reading the long chat. Longer notes: `PENDING.md`, `docs/handoff-2026-12-17.md`.

Updated: 2026-12-21. Branch: `panupong/test-management` (never push `main`; merge to `main` only when the owner says so).

## Done and pushed

- Run page normal view for non-GUI suites: chunks 0-6, unsaved strip, 5 tabs, evidence, theme tokens.
- A3a steps table (Mark all OK, step keys), A3b pictures/videos tied to a step (`attachments.step_index`).
- Polish (2026-12-21): compact 64 px step thumbnails, attach hint without wrapping, steps header on one row, NG note required in the API for manual saves (422 `STEP_NOTE_REQUIRED`; not for import, bulk, automation).
- Spec library design (A28) decided with the owner; draft mockups in `docs/mockups/drafts/spec-library/`; no code yet.
- Tests at last green: shared 212, API unit 747, API e2e 448, web 1457.

## In progress

Nothing uncommitted. Next piece to start: F3.

## Next

1. F3: "Log defect" on an NG step: defect form prefilled from that step (steps up to it, expected, actual from the NG note); copy the step evidence and the case reference pictures into the defect automatically (API); show the source step on the defect page. Mockups `docs/mockups/approved-queue/A23-F3-*`.
2. F4 root cause + modify point (PENDING A24), F2 compare dialog, expanded view v7, text/API case views (A25), environment display (A27), item 8 (R7).
3. Spec library phases 1-2 before the pilot (2027-01-04) after the owner sends the model-capabilities Excel and approves the plan.

## Waiting for the owner

- Merge `panupong/test-management` into `main`? (not asked yet to do it)
- Excel or picture of the model capabilities (modes, special modes), fictional model names.
- Start F3 next? Compact thumbnails were proposed and are being built.
- Manuals/slides outside the repo need the new Run page text and screenshots by hand.

Group A: A7 install B8-B11 before 2027-01-04; A12 on hold; A13 after the pilot; A15 later.

## Working rules for checkpoints

After each finished piece (or when little budget is left) commit, push and rewrite this file so the next session does not re-read the chat.
