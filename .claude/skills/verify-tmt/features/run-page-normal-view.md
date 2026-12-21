# Run page normal view

The Run page of a test run lists the cases of the run on the left and shows the selected case on the right. For a case with steps, a steps table (# / Action / Expected / Result) lets the tester judge each step OK, NG or Blocked, with "Mark all OK" for the whole case. Judged steps collapse to a badge; the result is only stored when the tester saves.

Approved mockup to compare with: `docs/mockups/approved-queue/A23-Run-normal-v5-state1-EN.png` (and `-state2-`, TH variants with `-TH`).

## Sub-features

- `run-open` opens a run and a case by URL and by clicking a row in the case list.
- `run-steps-table` shows the steps of the selected case with their actions and expected results.
- `run-step-judge` sets OK / NG / Blocked for one step with the result buttons or keys `1` `2` `3`.
- `run-mark-all-ok` judges every step OK with one button (or `Shift+1`) and then offers "All steps judged".
- `run-ng-note` requires a note under an NG step ("What was different?").
- `run-save` stores the case result with "Save" or "Save & next" (writes data).

## How to get to it (user POV)

- Sidebar `Test runs` (Thai: ทดสอบรัน), choose `RUN-4`, choose case `AO-007` in the list.
- Open `/projects/1/runs/4?case=<run case id>` directly (the run case id comes from `GET /projects/1/runs/4/cases`).
- Test plans, open a plan, open one of its runs.

## Driving it with drive.cjs

Preconditions:

- Launch is `READY`, doctor passes. `RUN-4` / `AO-007` is untested with four steps (fresh seed).
- Signed in as `demo.lead`.

- **Open the case.** `const {project,run,cases}=await d.findRun(page,'RUN-4'); await d.go(page, \`/projects/${project.id}/runs/${run.id}?case=${cases.find(c=>c.displayId==='AO-007').id}\`)`. A table named `Steps`(Thai: ขั้นตอน) with four`tr[data-step-row]`rows appears; the header reads`Steps (4)`.
- **Judge one step.** `page.getByRole('group',{name:'Result of step 1'}).getByRole('button',{name:/OK/}).click()`. Row 1 shows a green disc; the line "1 of 4 steps judged" (Thai: ตัดสินแล้ว 1 จาก 4 ขั้นตอน) appears.
- **NG needs a note** (own path: do this on a fresh page, not before Mark all OK). Click `NG` in `Result of step 2`. A box labelled "What was different?" with "Required for NG" appears: `page.locator('#step-note-1').fill('...')`. Saving without it is refused with "Write what was different before saving."
- **Mark all OK** (a separate path: start from a fresh page, `d.open` again). It judges only unjudged steps and keeps any existing NG or Blocked judgement, so after the NG step above it ends with "4 of 4 judged", step 2 still NG and "Suggested: NOT PASS". The "suggested result OK" line is only expected from a fresh page. `page.getByRole('button',{name:/Mark all OK/}).click()` (Thai: ทุกขั้นตอน OK). The progress reads "4 of 4 steps judged", the button becomes disabled "All steps judged", and a line "All steps executed — suggested result OK" is shown.
- **Do not save unless the recipe is about saving.** Saving changes the scratch database: `page.getByRole('button',{name:/Save & next|บันทึกและถัดไป/}).click()`, then read back `d.api(page,'GET',\`/projects/${pid}/runs/${run.id}/cases\`)`and expect`AO-007`status`ok`.
- **Proof.** `d.shot(page,'f1-en-mark-all-ok')` before and after the click, and the API read-back showing the status unchanged (draft) or changed (saved). Compare with the mockup picture above. `scripts/smoke-features.cjs` runs the unsaved version.

## Gotchas

- The case page starts a timer by itself (it counts from 0:00 when the case opens), shows "Unsaved changes" after the first click and has a "Pause all timers" control. All three are part of the page, not defects. Nothing is stored until Save: closing the browser or the context discards the draft.
- The `Result of step N` group label and the row label `Step N` are English in every language; the visible button texts are translated.
- Judged steps collapse; to change one, click its `Change step` link (aria-label `Change N`).
- Only `AO-007` has steps in the seed. The other `RUN-4` cases are plain cases (status buttons only), so a recipe about steps must open `AO-007`.
- An unsaved draft is kept in the browser: after a failed drive, open the case in a new browser context (every `d.open` is one) so old drafts do not leak in.
- `?case=` takes the run case id, not the display id. Look it up with `findRun`.
- The first visit after launch compiles the page and can take 20 s or more.
