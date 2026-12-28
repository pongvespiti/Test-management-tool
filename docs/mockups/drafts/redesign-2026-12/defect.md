# Defect pages: detail, report form, way in from the list

Status: proposal of 2026-12-28, not approved. Tag on the pictures: `D`. Data is made up.

**Evidence.** No users were interviewed. The basis is the owner's messages (A22, A24, A33 and the brief of 2026-12-28), the approved pictures A23-F3 and A24-F4, the source in `apps/web/src/features/defects` and `apps/api/src/modules/defects`, and pictures of the page as built after the repairs of 2026-12-27. Those as-built pictures only show a New defect seen by a developer; the other states were read from the source. The `fc-*` pictures named in the task show the Team page, so they were not used. How often a job happens is an estimate, marked as such.

## 1. In short

The page as built answers "what failed" well. It does not answer "what do I do now". So the failure part stays, and these change:

1. A **next-step band** under the title: where the defect is on its path, whose turn it is, one main button.
2. The form of that step opens **inside the band**, not in a dialog, so the failure stays on the same page while typing.
3. A **fix card**: root cause, type of cause, modify point, fix build, retest.
4. **One time line** in place of two tabs, a shorter report form, and the way back to the same filtered list with previous and next.

## 2. Pictures

| File (`defect-…`)    | Shows                                                          | Sizes                                          |
| -------------------- | -------------------------------------------------------------- | ---------------------------------------------- |
| `tester`             | Detail as tester, resolved, waiting for the developer          | th 1440 (whole page), en 1440, th 1280         |
| `new`                | Lead with a new defect: main action is Assign                  | th 1440                                        |
| `resolve`            | Developer marks resolved with root cause and modify point      | th 1440                                        |
| `conflict`           | Same form, the lead changed the defect meanwhile; text is kept | th 1440                                        |
| `retest`             | Ready for verification: tester records OK or NG                | th 1440, en 1440, th 1280, th 390 (whole page) |
| `reopened`           | Developer sees at once what the retest found                   | th 1440 (whole page)                           |
| `closed`             | Closed, read-only role, full page with time line               | th 1440 (whole page)                           |
| `form`               | Report a defect from the NG step                               | th 1440, en 1440, th 1280, th 390              |
| `list`               | List "Waiting for me" with the pane                            | th 1440, en 1440, th 1280, th 390              |
| `optionA`, `optionC` | Sketches that were not chosen                                  | th 1440                                        |

Described below but not drawn: the build question of Send for verification, the Assign dialog (the existing one), a rejected defect, the slim bar when scrolling, loading and error pages, Jira and exploratory rows.

## 3. Critique of the page as built

### Already right, kept

- The failing step is marked inside the steps; the expected and actual pictures are whole and side by side, with Compare.
- "Open this step in the run" leads to the exact step.
- Evidence copied from the run keeps its true author.
- The form has two columns, a fixed footer, an evidence picker and a guard for unsaved changes.
- Developers can comment. The server owns the workflow, and a fix build is required for Ready for Verification.
- The list has a resizable pane and keeps filters in the address.

### Findings

Severity 4 = blocks or loses work, 3 = major, 2 = minor, 1 = cosmetic.

| #   | Finding (source)                                                                                                                  | Sev | Heuristic                | Answer                                                                 |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | --- | ------------------------ | ---------------------------------------------------------------------- |
| 1   | On a conflict (409) or a refused step (422) the dialog closes and the typed text is lost (`defect-workflow.tsx`)                  | 4   | Error recovery           | Form stays open with a message, text kept                              |
| 2   | "Assigned" can be pressed on the detail page with nobody chosen; only a comment dialog opens and the API does not check           | 4   | Error prevention         | Assign always opens the person or team chooser; API refuses without it |
| 3   | Editing has no conflict check, so the last save silently overwrites the other person's                                            | 4   | Error prevention         | Same check as the status step                                          |
| 4   | Every allowed step is a button for everyone who may write, with no hint whose turn it is                                          | 3   | Status, recognition      | Band with turn and one main button                                     |
| 5   | No place for root cause and modify point (A24-F4 is decided but not built), so the tester cannot tell what to test around the fix | 3   | Match with the real work | Fix card and resolve form                                              |
| 6   | About 19 fields when reporting, among them Fixed in, which cannot be known yet; the title repeats the case title, not the fault   | 3   | Minimalism               | 7 things to check, the rest filled in and folded                       |
| 7   | "Expected" lists all steps, "Actual" only the failing one, so the two cannot be compared by reading                               | 3   | Consistency              | Failing step only on both sides; all steps stay below                  |
| 8   | The way back goes to the unfiltered list; no previous or next                                                                     | 3   | Control, efficiency      | Back link names the view and count; J and K                            |
| 9   | Run and case are repeated in five places; "Found in" repeats build and environment; many rows show only a dash                    | 2   | Minimalism               | Each fact once; empty rows are not drawn                               |
| 10  | What the last retest found is only in the list pane, not on the page                                                              | 3   | Visibility               | First thing in the band when reopened, and in the fix card             |
| 11  | History sentences are stored in English; the comment made with a step stands apart from that step                                 | 2   | Match, language          | One time line, sentences built from data in the user's language        |

## 4. Jobs per role

| Role            | Job                                 | How often (estimate)             | Needs first                                            |
| --------------- | ----------------------------------- | -------------------------------- | ------------------------------------------------------ |
| Tester          | Report an NG without retyping       | Several a day during a run       | Title, actual, evidence                                |
| Tester          | Retest a fix                        | In batches, when a build arrives | Fix build, steps, modify point, OK / NG                |
| Tester          | See what became of my defect        | Daily                            | State, who has it                                      |
| Developer       | Understand and reproduce            | Each new defect                  | Expected beside actual, step, build, unit, environment |
| Developer       | Say what was wrong and what changed | Once per fix                     | Cause, modify point                                    |
| Developer       | Hand over when a build exists       | In batches                       | Fix build                                              |
| Lead            | Confirm and give to someone         | Daily                            | Severity, topic, person or team                        |
| Lead            | Find what is stuck                  | Daily to weekly                  | Age, holder                                            |
| Manager, viewer | Check whether a serious one is done | Around a release                 | State, retest result, history                          |

## 5. Options

- **A, fix first, workflow at the side** (`defect-optionA`): closest to today, with the fix card on top and the workflow card in the right column.
- **B, next-step band** (`defect-tester`): turn and action across the top, failure directly below.
- **C, desk** (`defect-optionC`): the list stays at the left, the detail beside it.

Counts are read from the pictures and the described flow, not measured with people.

| Question (1440x900)                               | A                                         | B                                             | C                                                          |
| ------------------------------------------------- | ----------------------------------------- | --------------------------------------------- | ---------------------------------------------------------- |
| Whose turn is it                                  | Not said, only the state                  | Said in words                                 | Said in words                                              |
| Mark resolved, clicks besides typing and choosing | 2, in a dialog over the failure           | 2, failure readable below the form            | 2, failure readable                                        |
| Retest OK, clicks                                 | 3 (dialog)                                | 2 to 3 (from a list: open, OK, Save)          | 2 to 3                                                     |
| Failure in the first screen, no form open         | Pictures and all steps, below the fix     | Pictures, all steps and start of the evidence | Pictures, all steps and the evidence                       |
| Next defect in the same view                      | Back, then open                           | 1 press (J)                                   | 1 click                                                    |
| What is lost                                      | Before a fix exists the top card is empty | About 125 px for the band (measured)          | List titles are cut; facts have no column; no room at 1280 |
| Phone                                             | Action ends below everything              | Action first                                  | Must fall back to B                                        |
| Score, 1 to 5: tester / developer / lead          | 2 / 3 / 2                                 | 5 / 5 / 4                                     | 4 / 4 / 5                                                  |

**Decision: B.** It is the only one that puts the answer to "what do I do now" first for every role, at every size. Borrowed: from C previous and next plus the return to the same filter; from A the fix card, but placed after the failure. The lead's need to run through many defects is met by the list with its pane, which already exists.

## 6. The chosen page

From top to bottom:

1. **Way back**: "Defects · Not closed 36", then "12 of 36" with up and down.
2. **Head**: key, state, severity, priority, age, release, topic, title. Buttons: copy link, Edit (outline, no longer blue), more (Delete, for the lead).
3. **Band**: path with dates, turn, sentence, main button, "Other steps".
4. **What failed**: step n of m, expected beside actual with picture, words, how often seen and origin; steps; more evidence.
5. **Fix**: appears from Resolved on, one block per round, newest open, older folded.
6. **Comments and history**: composer on top, newest first, filter All / Comments / History.
7. **Right column**: people, found on, links.

### Who does what in each state

This table is the rule; `src/pages/defect/rules.cjs` holds the same for the pictures. "Turn" decides the blue button. Everybody with the right to write can still act when it is not their turn (somebody is on leave), but then the button is an outline.

| State                  | Turn     | Main button                                       | Other steps                                 | Everyone else sees       |
| ---------------------- | -------- | ------------------------------------------------- | ------------------------------------------- | ------------------------ |
| New                    | Lead     | Assign… (goes to Assigned in one step)            | Confirm and assign later (Open), Reject…    | Waiting for the lead     |
| Open                   | Lead     | Assign…                                           | Reject…                                     | Waiting for the lead     |
| Assigned               | Assignee | Start fixing                                      | Mark resolved, Give back (Open), Reject…    | Waiting for the assignee |
| In progress            | Assignee | Mark resolved                                     | Back to assigned                            | Waiting for the assignee |
| Resolved               | Assignee | Send for verification… (asks for the fix build)   | Reopen…                                     | Waiting for the assignee |
| Ready for Verification | Reporter | Result form: OK closes, NG reopens                | Reopen… (without a retest, reason required) | Waiting for the reporter |
| Closed                 | Nobody   | None; "Done" with who, build, result and date     | Reopen…                                     | The same                 |
| Reopened               | Assignee | Start fixing; the retest's finding is shown first | Mark resolved                               | Waiting for the assignee |
| Rejected               | Reporter | Reopen… (outline) if they do not agree            | None                                        | "Rejected by X: reason"  |

| Role            | May do on the page                                                                 |
| --------------- | ---------------------------------------------------------------------------------- |
| Lead            | Everything, also Delete                                                            |
| Tester          | Report, edit, assign, comment, evidence, every step                                |
| Developer       | The same as today; closing is question 1 below                                     |
| Manager, viewer | Read, compare, open run, copy link. No composer; the band says "You can only view" |

If the reporter has left or cannot write in the project, the turn goes to the lead. With no assignee, turn "Assignee" also goes to the lead.

### Every action

| Trigger                | Rule                                                                                                          | Feedback                                                                       | Failure                                                                          |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Assign… / Change…      | Existing Assign dialog; person or team required; a team means its lead                                        | Path moves, people card changes, toast with the name, assignee is notified     | Dialog stays, message inside                                                     |
| Start fixing           | One press                                                                                                     | Button shows a spinner, then the band changes. Wrong press: Other steps, Back  | Band unchanged, toast with Try again                                             |
| Mark resolved          | Form opens in the band, focus on Root cause. Cause, type and modify point required; build optional            | Form closes, fix card appears, focus goes to the band heading                  | First missing field gets focus and a message under it                            |
| Send for verification… | Only the build is asked; builds of the defect's release, newest first; filled in if given at Resolved         | Reporter and assignee are notified                                             | No build in the release: message with a link to add one (lead) or "ask the lead" |
| Retest result          | Nothing is chosen at first and Save is disabled. OK: note optional. NG: note required. A picture can be added | Button text says what will happen: "Save OK and close" or "Save NG and reopen" | Stays open with choice and note                                                  |
| Reject… / Reopen…      | Reason required                                                                                               | Reason becomes part of that step in the time line                              | Stays open                                                                       |
| Compare                | Existing comparison                                                                                           | Esc closes, focus returns                                                      | Missing picture: name and "cannot be opened"                                     |
| Add file or Ctrl+V     | Same types and size limits as today; paste works when no text field has focus                                 | Card with progress, then who and when                                          | Card stays red with reason, Try again and Remove                                 |
| Comment                | Ctrl+Enter or button; mention as today                                                                        | Appears on top of the list                                                     | Text stays in the box                                                            |
| Up / down, K / J       | Neighbour in the view the page was opened from; keys do nothing while typing                                  | Band and title change, focus on the title                                      | At the end the button is disabled                                                |
| Back link              | Same view, filters and sort, with this row selected                                                           | Scrolls to the row                                                             | Opened from a link: goes to "Not closed", no "n of N"                            |
| Edit                   | Today's form, with the same groups as the report form; also cause and modify point after Resolved             | Old and new value in the history                                               | On a conflict each differing field shows both values                             |
| Delete (lead)          | Confirm with key and title, says that comments and evidence go too                                            | Back to the list with toast                                                    | Dialog stays                                                                     |

Keys: `J` next, `K` previous, `C` comment, `E` edit, `Esc` closes the open form (asks if there is text). Typed text of the open form is kept in the browser per defect and user until saved, cancelled or signed out.

### States of the page

- **Loading**: head, band and two picture boxes as grey shapes of the final size, so nothing jumps.
- **Not from a run**: no step marker or run link; the failure card shows description, expected and actual. Expected or actual that is empty is left out, never a dash.
- **No picture**: the half shows only words; the actual half offers "Add picture" to those who may write.
- **No fix yet**: no fix card, because the band already says who works on it.
- **No comments**: only the composer and "Reported by …" in the time line.
- **Error**: the page shell with "Could not open this defect", Try again and Back. A failed time line does not hide the failure.
- **Not found or no permission**: the same neutral page for both, with Back to Defects.
- **Changed by someone else, form closed**: refreshed quietly on return to the tab. **Form open**: see `defect-conflict`. The band shows the new state, the text stays, and the button saves against the new state if that step is still allowed; otherwise it is disabled and the message says why.
- **Connection lost**: message in the band, text kept, Save can be pressed again.
- **Wide change while scrolling**: when the band has left the screen, a slim bar with key, state and main button sticks under the header.

## 7. Report a defect from an NG step

- Opened from the failing step of a run. The tester normally checks the title, chooses the severity and presses once.
- **Title** starts with the first sentence of the note of the NG step, cut at a word to the length limit of the field, not with the case title. With no note it is empty. It always has the focus. The picture shows it after the tester made it shorter.
- **Expected and actual** are the failing step only. All steps, precondition, build, unit and environment are filled in and listed at the right; "See or change" opens them in place.
- **How often**, x of y: starts at 1 of 1; x cannot be larger than y. The picture shows a filled example.
- **Severity** starts at Major and priority at Medium, as in the database today. The line under severity explains the chosen level.
- **Send to** starts at "Let the lead choose".
- **Evidence** of the step is ticked, each with its author. Unticked files stay in the run.
- **Duplicate check**: "This case has no open defect yet". If one exists, a yellow line names it with "Link the NG to it" next to "Report a new one".
- After saving: the dialog closes, the step shows the key, and a toast offers "Open". If the save fails, everything stays. If one file fails, the defect is saved and that file is listed with Try again.
- Closing with changes asks first, as today.
- "New defect" from the list uses the same form without the run part; release and build are chosen by hand.

## 8. The way in from the list

- New first view **Waiting for me**, grouped by what to do: Fix again, Needs a build with the fix, Fixing, Start. A tester gets To retest and Rejected; a lead gets To assign. Inside a group: severity, then oldest.
- Today's quick views, stuck view, filters, group by and sort stay. The holders strip stays in the stuck view.
- One click selects a row and fills the pane. The pane carries the same turn, sentence and main button. Steps with a form open the full page with the form open. Enter or a double click opens the full page.
- On a phone there is no pane; a tap opens the page.
- The address keeps the view, so the back link and "n of N" work after a reload.

## 9. Where today's information went

| Today                                        | Now                                                                                 |
| -------------------------------------------- | ----------------------------------------------------------------------------------- |
| Status, severity, priority                   | Head, once                                                                          |
| Workflow buttons                             | Band: main button and Other steps                                                   |
| Edit (blue)                                  | Head, outline                                                                       |
| Copy link                                    | Head, icon                                                                          |
| Delete                                       | Head, more menu, lead only                                                          |
| Banner "from run, case, step"                | Under the actual picture, and in Links                                              |
| Found in run card, linked results, unlink    | Links card: run, case with result, plan; more results below; unlink in the row menu |
| Expected and actual text                     | Beside each other in What failed                                                    |
| Steps and precondition                       | Under the pictures, failing step marked                                             |
| Description                                  | First line of What failed, only if filled in                                        |
| Attachments                                  | Expected and actual on top, others under More evidence                              |
| Assignee, fixing team, reporter              | People card                                                                         |
| Release, topic                               | Head                                                                                |
| Found in build                               | Found on card and under the actual picture                                          |
| Found in (free text)                         | Found on card, only if it says something the build and environment do not           |
| Environment                                  | Found on card: pinned values, then "8 more values"                                  |
| Fixed in build, Fixed in (free text)         | Fix card; the old free text is shown only on defects that already have it           |
| Reported, resolved, closed and updated dates | Path in the band; the exact time in the time line                                   |
| Jira key, status, last sync, sync button     | Links card, only when Jira is connected or a key exists                             |
| Exploratory session link                     | Links card, in place of the run                                                     |
| Comments tab, Activity tab                   | One time line with a filter                                                         |
| Retest note (list pane only)                 | Band when reopened, fix card, and still in the pane                                 |

Jira and exploratory rows are not in the pictures because the sample defect has neither.

## 10. Check of the choice

**Heuristics.** Status: path and turn. Match: OK / NG, build and unit are the team's words. Control: back, Esc, Back to assigned. Consistency: same step names in list, pane and page; one blue button. Prevention: required fields per step, chooser for Assign. Recognition: the sentence says what to do. Efficiency: J / K, Ctrl+V, Ctrl+Enter. Minimalism: each fact once. Recovery: text kept in every failure. Help: hints under the two fields people mix up, cause and modify point; the ⓘ help stays.

**Weak points of the choice.** (1) At 1280x720 an open form pushes the pictures to the lower half; the retest line therefore repeats what to look at. (2) The path takes a line although experts know it; it stays because it carries the dates, and on a phone it is reduced to "step 6 of 7". (3) The turn is a rule, not a fact; when it guesses wrongly, everybody can still act. (4) English "Ready for verification" wraps in the path; harmless.

**Size.** The page shows one defect, so the number of runs matters for the list, the neighbours and the duplicate check:

| Runs in the project | What happens                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 50                  | Everything may fit on one page of the list                                                                                                                        |
| 300 (like the data) | 36 open in the opening scope; Waiting for me has 12 for this developer. The list is paged as today                                                                |
| 3,000               | Neighbours and "n of N" must come from a query with the same filter and sort, not from a loaded list. Counts per view in one query. Closed defects only under All |

A time line longer than 20 entries shows the newest 20 and "Show older". A defect linked to more than 5 results shows 5 and "Show all".

## 11. Needs from API and database

**Database**

1. `defect_cause_types`: list per project, editable by the lead, seeded with the 8 types of A24-F4. Project switch "root cause required", on by default.
2. `defect_fix_rounds`: defect, round, cause type, root cause, modify point, fixed by and at, build, retest result, by, at and note. One row per attempt, so a reopened defect keeps its first fix. Existing defects with a fix build get round 1 without a cause.
3. `defects.seen_count`, `defects.tried_count`, both optional.
4. Attachment origin: run case, step, original time, build and unit at that moment. Older copies show only what is known.
5. Comment linked to the step (transition) it was written with.

**API**

1. `DefectDTO`: `turn` (user, or role lead, or none), `mainStep`, `rounds`, topic, plan, linked results with build and unit. The server owns the turn; the web only shows it.
2. Resolve takes cause, type and modify point; verification result takes OK / NG, note and files and closes or reopens in one transaction.
3. Refuse `assigned` without assignee or team. Require a reason for reject and reopen.
4. Conflict check on edit as on the status step (409 with the current defect).
5. History as type and data, so the web writes the sentence in Thai or English.
6. `waitingFor=me` filter and count; neighbours for a defect within a filter and sort.
7. Open defects of a case, for the duplicate check.

## 12. Size by steps

Each step can be released alone. S = small, M = medium, L = large.

| Step | Content                                                                             | Size | Needs                   |
| ---- | ----------------------------------------------------------------------------------- | ---- | ----------------------- |
| 1    | Safety: keep text on conflict, no Assigned without a person, conflict check on edit | S    | API 3, 4                |
| 2    | Band with turn and one main button; Assign dialog on the page; outline Edit         | M    | API 1 (turn, main step) |
| 3    | Root cause, modify point, rounds, retest result and fix card                        | L    | Database 1, 2; API 2    |
| 4    | Failure card, facts once, one time line                                             | M    | Database 4, 5; API 5    |
| 5    | Shorter report form, how often, duplicate check                                     | M    | Database 3; API 7       |
| 6    | Waiting for me, neighbours, way back                                                | M    | API 6                   |

Order as listed: step 1 stops loss of work, step 3 delivers what was decided in A24-F4.

## 13. Open questions

1. **May a developer close a defect?** Today the API allows it. Recommendation: no. Only a tester or the lead closes, after a retest, because the release gate only counts open Critical and Major defects: closing takes the defect out of the gate, so an untested fix could make a release look ready.
2. **Does an OK retest on the defect change the result in the test run?** Recommendation: no. The NG belongs to the build it was found on and the report must keep it. The run on the new build records its own result.

Everything else follows earlier decisions or the recommendation above.
