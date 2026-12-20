# Checkpoint (rolling; overwrite at every milestone)

Read this first when resuming; it replaces re-reading the long chat. Longer notes: `PENDING.md`, `docs/handoff-2026-12-17.md`.

Updated: 2026-12-20. Branch: `panupong/test-management` (never push `main`; merge to `main` only when the owner says so).

## Done and pushed (last commit `6091eb1`)

- Run page normal view for non-GUI suites: chunks 0-6, unsaved strip, 5 tabs, evidence, theme tokens.
- A3a steps table (Mark all OK, step keys, NG note check in the web), A3b pictures/videos tied to a step (`attachments.step_index`).
- Spec library design (A28) decided with the owner; mockups in `docs/mockups/drafts/spec-library/`; no code yet.
- Tests at last green: shared 211, API unit 745, API e2e 447, web 1449.

## In progress (uncommitted in the working tree)

Polish after A3b: compact step thumbnails (~64 px, actions on hover/focus), attach hint never wraps (container query), NG note required in the API for manual saves only (not import/automation/Jira), steps header one row (check top of panel in a screenshot EN+TH).
A first workflow run was cut off by the usage limit; partial API changes exist (`results.controller.ts`, `results.service.ts`, `packages/shared/src/logic/steps.ts`, `v11.test.ts`).

## Next

1. Finish/verify the polish above, commit, push.
2. F3: Defect from an NG step (copy step evidence and reference pictures into the defect, fill actual result from the note).
3. F2 compare dialog, F4 root cause + modify point, expanded view v7, text/API case views (A25), environment display (A27), item 8 (R7).
4. Spec library phase 1-2 before the pilot (2027-01-04) once the owner sends the model-capabilities Excel (fictional names) and the plan is approved.

## Waiting for the owner

- Merge `panupong/test-management` into `main`? (not asked yet to do it)
- Excel or picture of the model capabilities (modes, special modes), fictional model names.
- Start F3 next? Compact thumbnails were proposed and are being built.
- Manuals/slides outside the repo need the new Run page text and screenshots by hand.

Group A: A7 install B8-B11 before 2027-01-04; A12 on hold; A13 after the pilot; A15 later.

## Working rules for checkpoints

After each finished piece (or when little budget is left) commit, push and rewrite this file so the next session does not re-read the chat.
