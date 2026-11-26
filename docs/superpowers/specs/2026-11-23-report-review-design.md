# Test report review: approval, comments, manager rights — design

Status: approved by the owner (2026-11-23), with pictures in comments, test plan review and the locked-plan rule below.

## Why

Each topic (or sub-topic) of a test plan gets its own test report, which is printed and signed on
paper. Today the tester writes it in TMT (Test plan page → tab **Test report** → Team form), and the
review happens outside the tool: the lead and the manager send messages asking for changes, and
the manager says by message when a report is approved. Nobody can see in TMT which reports are
approved, what was asked, or whether it was fixed.

Goal: the review happens in TMT, next to the report, and everyone sees the same status.

## Who does what (decided by the owner)

| Role    | Writes the report                          | Comments | Marks a comment fixed | Approves | Records test results |
| ------- | ------------------------------------------ | -------- | --------------------- | -------- | -------------------- |
| Tester  | yes                                        | yes      | yes                   | no       | yes                  |
| Lead    | yes                                        | yes      | yes                   | yes      | yes                  |
| Manager | yes (report texts and test plan rows only) | yes      | yes                   | yes      | **no**               |
| Viewer  | no                                         | no       | no                    | no       | no                   |

## Goals

1. **Approve button per report** — a report = one topic / sub-topic of one plan (the same unit as
   the Team form and `topic_report_notes`: `planId` + topic key). Lead and manager can approve.
2. **Approval does not lock.** The report and its runs stay editable after approval.
3. **Any change after approval sends the report back to "Waiting for review"** automatically and
   notifies whoever approved it. A change is:
   - saving the report texts / test plan row of that topic (`PUT …/topic-summary/notes`),
   - recording or changing a result, step result or remark of a run case in a run of that topic,
   - editing, adding, duplicating, re-running or deleting a run of that topic (header fields
     included: environment, build, judgement, tester).
4. **Export any time.** The exported files carry the status: `Draft` or `Approved` (with who and
   when). New placeholders `${report.status}`, `${report.approvedBy}`, `${report.approvedAt}`;
   the built-in Team-form Excel and the built-in test plan show them (test plan: one more
   column "Status").
5. **Comments on the report** (whole report of the topic, not on single fields). Tester, lead and
   manager can comment and reply. A comment stays **open** until someone marks it **Fixed**
   (button "Mark fixed", can be reopened). The report shows the number of open comments.
6. **Notifications (in-app only, as today)** on a new comment: the testers of the runs of that
   topic and everybody who already commented on that report (not the author). On a change after
   approval: the approver. On approval: the testers of the topic.
7. **Manager rights:** manager may edit report texts and test plan rows, comment, mark fixed and
   approve. Manager still may **not** record results or edit runs (unchanged).
8. **Reports menu:** Reports → Summary report keeps only the "Any dimensions" matrix; the Team
   form mode is removed there. Reports are written only in the plan's **Test report** tab.

## Non-goals

- No locking, no e-signature, no PDF signing — paper signing stays as it is.
- No comments on single fields or single Test IDs (people name them in the text).
- No e-mail notifications.
- No approval of the whole plan at once (the plan's own Complete & lock stays as is).

## Anti-goals

- A file marked **Approved** whose content changed after the approval. (Hence goal 3.)
- Managers being able to change test results.
- Testers losing work because a report is "approved" (no lock).

## Approaches considered

1. **Status and comments per topic report (chosen).** Status fields live on the existing
   `topic_report_notes` row (one per plan + topic). Comments reuse the existing comments module
   with a new entity type and a "resolved" flag. Fits every decision and reuses what exists.
2. Approve the whole plan once — simpler, but the team signs reports topic by topic.
3. Reuse the test case review workflow (menu Reviews) — built for cases, would duplicate the
   Test report tab and need large changes.

## Decided parts of the how

- **Data**
  - `topic_report_notes`: `review_status` (`draft` | `approved`, default `draft`),
    `approved_by_id` (user, set null on delete), `approved_at`, plus `changed_after_approval_at`
    (when it went back to draft because of a change; shown as "Changed after approval on …").
    A report without a row is `draft`. Approving a topic that has no row creates it (texts copied
    from what the report shows, as the notes save already does).
  - Comments: new `CommentEntityType` value `topic_report`, `entityId` = the
    `topic_report_notes.id` (the row is created on the first comment if missing). New columns on
    `comments`: `resolved_at`, `resolved_by_id`. Only `topic_report` comments use them.
- **API** (all under `/projects/:projectId/plans/:planId/topic-summary`, `topic` in the body or
  query like today):
  - `POST …/approve`, `POST …/unapprove` (lead, manager) — 409 `PLAN_LOCKED` on completed plans
    is **not** applied (approval is allowed on completed plans too, since signing happens after
    completion).
  - Existing comments routes accept `entityType=topic_report`; new
    `POST /comments/:id/resolve` and `POST /comments/:id/reopen` (tester, lead, manager; only for
    `topic_report`).
  - `TopicNotesDTO` / `TopicSummaryDTO` gain `status`, `approvedBy`, `approvedAt`,
    `changedAfterApprovalAt`, `openComments`.
  - "Back to draft" is done in the services that change results and runs: after the change, find
    the approved reports whose topic covers the changed run (topic text or suite name, as
    `runsInScope`) and set them to draft + notify the approver, inside the same transaction.
- **Permissions:** new keys `editReports` (tester, lead, manager), `approveReports` (lead,
  manager), `commentReports` (tester, lead, manager). `PUT …/topic-summary/notes` moves from
  `writePlans` to `editReports`. Manager keeps no `writePlans` / result rights.
- **Web** (Test report tab, Team form):
  - status line under the title: "Draft" / "Approved by X · date" / "Changed after approval on
    date — waiting for review", with **Approve** / **Undo approval** for lead and manager;
  - a **Comments** card on the report: list with author, time, body, replies (flat list,
    newest last), "Mark fixed" / "Reopen", count of open comments in the card title;
  - the plan's **Test report** tab shows per topic in the topic picker a small status badge
    (Draft / Approved) and the open comment count;
  - Test plan tab (form): one more column **Status**; manager sees the edit pencil.
- **Reports menu:** Summary report mode switch removed; only the matrix remains there.

## Calls made by the designer (for the owner to check)

- **Replies are threads.** A comment can have replies (`comments.parent_id`); "Mark fixed" applies
  to the top comment of a thread; the open count counts open threads. Replies notify the thread's
  participants and the testers of the topic.
- **Status on printouts.** Every export carries `${report.status}`: a topic or sub-topic export
  shows that report's status; a single-run export shows the status of the run's sub-topic (its
  suite) report; the whole-plan export shows "Approved" only when every report of the plan is
  approved, else "Draft". The owner's own templates need the placeholder added where they want it.
- **What counts as a change (goal 3):** result/step result/remark changes by hand, in bulk and by
  JUnit/automation imports; run create/edit/duplicate/re-run/delete; report texts and test plan
  row saves. **Not** a change: attachments, defect links, comments on run cases, library case
  edits (runs keep their snapshot), renaming or reordering suites.
- **Renamed topic:** status and comments are keyed by plan + topic name; after renaming a suite or
  its topic the report starts as a new draft and the old thread is no longer shown (rare; accepted).

## What real review comments look like (owner's examples, 2026-11-23)

The owner shared a chat thread where a manager reviewed one step's test plan and two summary
reports (after export, in a chat app). The kinds of comment:

1. **Points at a spot with a screenshot** — a picture of the device table with a callout
   "please add model X", or of the approval box "make this box bigger".
2. **Asks for more test data** — add a model to the list and test it (= a new run → the report
   changes → goes back to review, goal 3).
3. **Asks about the test plan document**, not a topic report — "the project name must contain the
   version". The test plan is reviewed too.
4. **Asks about the layout / template** — the legend of a custom template had no N/A row while the
   results used N/A; the box size. (The built-in Team form legend already lists N/A, N/T,
   Blocked; a custom template needs its own fix. `${project.name} ${release.name}` gives a
   project name with the version.)
5. **The tester answers "fixed" with a screenshot of the corrected page.**

Changes to the design from this:

- **Pictures in comments:** a comment and a reply can carry pasted / attached images
  (the attachment store already supports `entity_type = comment`). The comment card shows them
  as thumbnails that open full size.
- **The test plan document is reviewed too:** the Test plan tab gets the same status line
  (Draft / Approved / Waiting for review), Approve button and comments card. Its status is one
  more `topic_report_notes`-like row keyed by the plan with the reserved topic key `@plan`
  (no clash with suite names, which cannot start with `@`). A change to any test plan row, any run
  of the plan, or the plan header sends it back to review. Its export carries the status in
  `${plan.reviewStatus}`, `${plan.approvedBy}`, `${plan.approvedAt}`.

## Locked plans (owner's choice)

After **Complete & lock plan**, reports and the test plan can still be commented on, comments can be
marked fixed, and they can be approved or un-approved. Their texts and test plan rows can **not** be
edited (409 `PLAN_LOCKED`, as for runs). To change them, a lead reopens the plan first.

## Left to the builder

- Exact wording and Thai translations of the new labels and notifications.
- Layout details of the comments card (reuse `features/collab/comments-panel.tsx`).
- Where in the exported Excel the status goes for the user's own templates (placeholders are
  enough; the built-in layouts put it next to the title).
- Tests: unit (status rules, permissions), API e2e (approve, back to draft on result change,
  comments resolve, manager rights), web tests for the status line and comments card.
