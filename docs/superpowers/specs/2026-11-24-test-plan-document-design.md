# Test plan document, Make / Check / Approve with signatures — design

Status: approved by the owner (2026-11-24) with the designer's calls below. Partly supersedes
`2026-11-23-report-review-design.md` (who approves, and the test plan tab).

## Why

The team's real test plan (one per step, e.g. step 1.1.4) is a controlled document: five topics
(Mobile application, Adapter firmware, Server, Voice skill, System), sub-topics numbered 1.1, 1.2 …,
columns Purpose, Test category, Test environment (mostly a diagram picture), Device under test
(text or a picture / table), PIC, Result, Doc No., Remark, and sign-off boxes Approve / Check / Make
with handwritten signatures and dates.

TMT's Test plan tab builds its rows from the plan's test runs. That cannot reproduce the document:

- topic and sub-topic names come from suites, so a suite without a topic shows the same name twice;
- sub-topics tested outside TMT (other teams: API test, GUI test …) or not tested in this step
  have no runs and so no row;
- names, numbering and order cannot be edited; there is no Test environment column.

The review the team does today (manager comments on a screenshot with a callout, lead checks,
manager approves, everybody signs) should happen in TMT, on the document itself.

## Decided by the owner

1. **The test plan is its own editable table per plan (step)** (option 1 of the mockup
   `test-plan-options-mockup.html`), not rows generated from runs and not a free sheet.
2. Every cell is editable: topic and sub-topic names, all columns; rows and topics can be added,
   deleted and moved. Numbers follow the order (1, 1.1, 1.2 …; no duplicates).
3. **Not tested in this step** = the row is shown grey (as in the team's file) and keeps all its
   data, still editable (people may type "-").
4. A new step starts from a copy of an earlier step's test plan, grey rows included.
5. Rows do not need test runs: other teams' sub-topics are filled in by hand. A row may be linked to
   suites of TMT; then empty cells are filled from the plan's runs of those suites.
6. **Test environment** column: pictures and / or text. Device under test: text and / or pictures.
7. **Doc No.**
   - Test plan Doc No.: typed by hand (comes from the company system); no automatic number.
   - Test summary Doc No. (one per topic summary report): as today (Edit texts).
   - **Test report Doc No.: new field per test run** ("Report Doc No."), separate from Test ID;
     the same number may be used by several runs; placeholder `${run.docNo}`.
   - Doc No. column of the test plan: taken from the linked sub-topic's test summary Doc No.; can be
     typed over; when not typed over it follows changes of the summary; typed by hand when there
     is no summary in TMT. No uniqueness check anywhere (one report may cover several sub-topics).
8. **Review in the table**: in review mode a reviewer clicks a cell, writes a comment; the cell turns
   yellow until someone presses "Fixed". A comment can carry pictures; a picture can be drawn on
   before sending (box, arrow, pen, highlighter, text). Replies as today.
9. **Sign-off levels** (Make / Check / Approve, as the paper form):
   - Tester presses **Submit for review** → signs **Make**.
   - Lead presses **Check** → signs **Check**. Lead cannot approve.
   - Manager presses **Approve** → signs **Approve**, from "waiting for check" or straight away.
     If the manager approved first, the status is "Approved – waiting for lead check"; the lead
     then presses Check without reviewing again. The document is **complete** when all three boxes
     are signed.
   - Any change after Make sends the document back to **Draft** and clears all signatures (the
     change is noted and the signers are notified).
10. **Signatures**: each user draws or uploads their own signature once (profile page). Pressing a
    sign-off button puts that picture and the date in their box. Nobody can sign with another
    person's signature; the time of each signature is kept.
11. **Two levels of review**:
    - The **page** (whole document) carries the official Make / Check / Approve signatures.
    - Each **row** has light "reviewed ✓" marks of the lead and of the manager (no signature), to
      follow progress. Editing a row clears its marks.
    - Check / Approve of the page warns when rows are not marked or comments are open, but allows it.
12. **The same Make → Check → Approve flow and signatures apply to the topic summary reports**
    (Test report tab), replacing "lead or manager approves" of the earlier design.
13. **Export**: Excel (team layout, grey rows, pictures in cells, signatures in the boxes), Print
    (A4 landscape, no buttons or comments) and PDF (the browser's "Save as PDF" of the print view).
    Print and Excel offer **"blank boxes to sign by hand"**; the hand-signed scan can be attached
    with the existing "signed copy" upload of the plan.
14. **Earlier steps**: "View another step" opens another plan's test plan read-only; **Compare with
    previous step** outlines changed cells and tags new rows. "Copy from step …" when starting.

## Non-goals

- Certificate-based digital signatures (PKI); the signature is a picture tied to the account. The
  owner checks with the company's QA / document control whether it may replace paper.
- Free drawing over the live page (drawing is on pictures attached to comments).
- Several people editing the same cell at the same moment (last save wins, as elsewhere in TMT).
- Pictures and signature images inside the owner's **own** Excel templates in this version (they
  get text placeholders; the built-in layout carries the images).

## Anti-goals

- A signed document whose content changed after signing.
- Losing typed text because runs were added, removed or renamed.
- Grey rows losing their data, or sub-topics disappearing because a step has no runs for them.
- Anyone signing for someone else.

## Approaches (decided)

1. **Own table per plan (chosen)** — rows stored per plan, seeded from an earlier step or from the
   runs, optional link to suites for generated values. Only option that keeps document names and
   order, grey rows, manual rows, per-row review and generated values together.
2. Generated from runs + manual rows (rejected): names / order stay tied to suites; rows vanish when
   a step has no runs; that is today's problem.
3. Free spreadsheet (rejected): nothing knows which row is which topic, so no per-row review, no
   generated results / Doc No., no back-to-review on change.

## Decided parts of the how

### Data (new migration)

- `test_plan_topics` (id, plan_id, name, sort_order).
- `test_plan_rows` (id, topic_id, sort_order, sub_topic, purpose, category, environment_text,
  device_text, pic, result, doc_no, doc_no_typed bool, remark, not_tested bool, suite_ids int[],
  lead_reviewed_by/at, manager_reviewed_by/at, updated_by/at).
  Pictures: attachments with entity type `plan_row` and a `slot` (`environment` | `device`).
- Generated values for a linked row with an empty cell: Device = "Test ID: env values" of the
  plan's runs of those suites; PIC = their testers; Result = judgement of those runs (as today);
  Doc No. = summary Doc No. of the linked sub-topic. Typed values win; `null`/'' means generated.
- Plans without rows (all existing plans) get rows on first open: one topic per Suite.topic (else
  suite name), one row per suite, with today's `topic_report_notes` texts and overrides copied in.
  After that the table no longer follows the runs.
- Copy: `POST …/plans/:id/test-plan/copy {fromPlanId}` replaces an **empty** table (refused when the
  table has rows: 409) with the other plan's rows; Result and review marks are not copied.
- `test_runs.report_doc_no` (text, default '').
- Review: `report_reviews` gains `made_by/at`, `checked_by/at`, `approved_by/at` (approved already
  exists) and status values `draft`, `submitted`, `checked`, `approved`; "complete" = approved and
  checked. `changed_after_approval_at` / `changed_by` / `change_note` kept for "back to Draft".
  The `@plan` row is the test plan document; topic rows stay the summary reports.
- Signatures: `users.signature_key` (storage key of a PNG, ≤ 200 KB); signing copies the picture
  into the review row (`made_signature_key` etc.) so a later change of the user's signature does
  not change signed documents.
- Cell comments: `comments.anchor` (text, e.g. `row:12:purpose`, `topic:3`), only on `topic_report`
  comments of the `@plan` review; an open comment makes that cell yellow.

### Permissions

- Edit the table, Submit (Make): `editReports` (tester, lead, manager) — Make is the tester's box;
  a lead or manager editing does not sign.
- Check: lead only (`checkReports`; admins act as lead). Approve: manager only (`approveReports` becomes manager only), plus admins on behalf of a named manager.
- Row "reviewed ✓": lead or manager, for their own mark.
- Completed plan: comments, marks and signatures allowed; editing refused (409 `PLAN_LOCKED`).

### Change after Make

Any edit of the table, of a linked run's results (rule of the earlier design), of the plan's printed
fields or of a summary report's texts clears the signatures of the affected document(s), sets Draft,
stores the note, and notifies everybody who signed.

### Web

- Test plan tab = the table of the mockup: inline edit, picture cells, ↑ ↓, + topic, + sub-topic,
  delete, "Not tested in this step", link suites, tags _generated_ / _typed_ / _no test run_.
- Header: Doc No. input, status and the three boxes (signature, name, date), buttons Submit /
  Check / Approve by role, "View another step", "Compare with previous step", "Copy from step …"
  (empty table only), Review mode, Export Excel, Print.
- Review mode: click a cell → comment pop-over with picture attach + drawing; side panel with
  threads, jump-to-cell, Fixed / Reopen.
- Profile: "My signature" — draw on a pad or upload; preview; replace.
- Print view (`/plans/:id/form/print?blank=1`): A4 landscape, grey rows, pictures, signature boxes.
- Test runs: "Report Doc No." in the run forms and list.
- Test report tab: the review bar shows Make / Check / Approve the same way.

### Export

- Built-in test plan Excel: team layout incl. Test environment column, grey fill for not-tested
  rows, pictures placed in their cells, signature images and dates in Approve / Check / Make (or
  empty with `blank=1`).
- Placeholders: `${run.docNo}`, `${plan.makeBy|makeAt|checkBy|checkAt|approveBy|approveAt}`,
  `${report.*}` same set for summary reports, `${table:topics.notTested|environment}`.

## Calls made by the designer (for the owner to check)

- Existing plans are converted on first open (not by a migration), so nothing changes until someone
  opens the Test plan tab.
- Copy from an earlier step is allowed only into an empty table, to avoid overwriting typed work.
- Compare matches rows by topic + sub-topic name; renamed rows show as new.
- A user's signature picture is copied into each signed document at signing time.
- Comments keep working on the whole document as before; cell comments are an addition.
- "Previous step" = the latest plan of the project created before this one; any plan can be picked.
- A row linked to several suites takes its generated Doc No. from the first linked suite that has a
  summary Doc No.
- Submit (Make) is open to testers and leads (a lead may prepare a plan); Check stays lead only.
- **Admins may also Approve (owner's decision)**, for when the manager agreed but cannot open TMT.
  The admin signs with **their own** signature, and must pick the manager they approve for; the box
  shows "approved for <manager> by <admin>" and the activity log keeps both (designer's call: nobody
  signs with another person's signature).

## Left to the builder

- Exact layout, wording and Thai labels; the drawing tool's look.
- Picture sizes in Excel cells and print; image formats (PNG / JPEG).
- Splitting into delivery steps (suggested: table + copy + run Doc No. → sign-off flow + signatures →
  cell comments + drawing → print / Excel / compare).
- Tests: unit (numbering, generated values, status machine), API e2e (copy, edit, sign flow, back
  to draft, permissions, locked plan), web tests (table editing, review mode, sign buttons by role).
