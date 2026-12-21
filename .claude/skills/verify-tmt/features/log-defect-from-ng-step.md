# Log defect from an NG step

From an NG step the tester presses "Log defect" and gets a two-column "New defect" dialog filled from the run case: the title, the steps to reproduce with the failing step highlighted, the expected and actual result, and the case environment on the left and right. The files of the case and of the failing step can be ticked to be copied into the defect, tagged "Expected screen" or "Actual screen". Leaving the dialog after adding files asks whether to keep or remove them.

Approved mockup to compare with: `docs/mockups/approved-queue/A23-F3-defect-form-EN.png` (TH: `-TH`).

## Sub-features

- `defect-open` the Log defect button appears on an NG step and opens the dialog titled "New defect", From `RUN-4 › AO-007 › Step 2 (NG)`.
- `defect-columns` the form is two columns at a wide screen; one column on phones.
- `defect-prefill` steps to reproduce list all steps with "Failed here" on the NG step; expected and actual are prefilled; "Failed at step 2" badge.
- `defect-copy-files` the "Attachments (N selected)" picker lists case reference pictures and step files, ticked by default, with the role tags `Expected screen` and `Actual screen` and the cap from `/options`.
- `defect-add-file` "Add file" or a pasted picture is saved as evidence of the failing step at once.
- `defect-keep-remove` cancelling after adding files asks "Keep 1 file as evidence of Step 2?" with Remove and Keep.
- `defect-create` "Create defect" stores the defect linked to the run case with its source step and copies of the ticked files.

## How to get to it (user POV)

- Run page, open case `AO-007`, press `NG` on a step, write the note, press `Log defect` on that step.
- The case-level "Create defect from this result" (Result tab) opens the older one-step dialog; it is a different entry point and is not covered here.

## Driving it with drive.cjs

Preconditions:

- Launch is `READY`, doctor passes, signed in as `demo.lead` (a role that may log defects).
- The seed has no reference picture on `AO-007` and no file on step 2. The script adds them through the API as setup (a reference picture on the library case, a screenshot on step 2). They stand in for files a tester or case author added earlier.

- **Whole recipe in one command.** `node scripts/proof-log-defect.cjs en` (Thai: `th`). It prints PASS/FAIL per check and writes `f2-<lang>-*.png` and `f2-<lang>-checks.json`; exit 0 only when all pass.
- **Judge step 2 NG.** `page.getByRole('group',{name:'Result of step 2'}).getByRole('button',{name:/NG/}).click()`, then `page.locator('#step-note-1').fill('Unit missing from the list')`. The `Log defect 2` button (Thai: `แจ้ง defect 2`) appears next to the note.
- **Open the dialog.** `page.getByRole('button',{name:/^Log defect 2/}).click()`. The dialog shows "New defect", `Step 2 (NG)`, the heading `Attachments (2 selected)` (Thai: ไฟล์แนบ (เลือก 2)), the tags `Expected screen` and `Actual screen`, and `Severity` in the right column.
- **Create.** Fill the `Title` field (Thai: ชื่อเรื่อง), click `Create defect` (Thai: แจ้ง defect). The dialog closes.
- **Read back.** `GET /projects/1/defects?q=<title>`, then `GET /projects/1/defects/<id>`: `links[].runCaseId` is the run case, `sourceStepIndex` is `1`, `attachments[].role` holds `expected_screen` and `actual_screen`, and the copies are new attachments (own stored file) while the sources stay on the case.
- **Keep / remove.** Open the dialog again, `getByLabel('Add file').setInputFiles({name:'extra.png',mimeType:'image/png',buffer:d.tinyPng()})`, click `Cancel`. An alert dialog asks to keep the file; click `Remove` (Thai: เอาออก). Read back `GET /projects/1/attachments?entityType=run_case&entityId=<id>`: the file is gone from step 2.
- **Proof.** Screenshots `f2-en-3-dialog.png` (compare with the mockup), `f2-en-4-after-create.png`, `f2-en-5-keep-prompt.png`, and the stored defect in `f2-en-defect.json`.

## Gotchas

- Needs the seed-lacking files above; without a reference picture there is no "Expected screen" tag, which is a failure of the precondition, not a reason to drop the check.
- The script creates one defect per run (`BUG-n` counts up); relaunch for a clean database.
- The `Log defect N` button needs the step to be judged NG in the draft; the result does not have to be saved first, and the script leaves the case unsaved.
- The step tag text `Step 2 (NG)` appears twice in the dialog (header and steps list): use `.first()`.
- Pasting a picture into the dialog needs a real clipboard event; use `Add file` instead.
- The attachment cap (`maxDefectCopyAttachments`) comes from `GET /options`; do not hard-code it in checks.
- File roles are stored as `expected_screen` / `actual_screen`, the screen tags in the UI read `Expected screen` / `Actual screen`.
