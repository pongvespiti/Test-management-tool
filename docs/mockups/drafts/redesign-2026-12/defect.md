# Defect pages: detail, report form, way in from the list

Status: proposal of 2026-12-28, repaired the same day after two reviews (section 14), not approved. Tag on the pictures: `D`. Data is made up.

**Evidence.** No users were interviewed. The basis is the owner's messages (A22, A24, A33 and the brief of 2026-12-28), the approved pictures A23-F3 and A24-F4, the source in `apps/web/src/features/defects` and `apps/api/src/modules/defects`, and pictures of the page as built after the repairs of 2026-12-27. Those as-built pictures only show a New defect seen by a developer; the other states were read from the source. The `fc-*` pictures named in the task show the Team page, so they were not used. How often a job happens is an estimate, marked as such.

## 1. In short

The page as built answers "what failed" well. It does not answer "what do I do now". So the failure part stays, and these change:

1. A **next-step band** under the title: where the defect is on its path, whose turn it is, one main button.
2. The form of that step opens **inside the band**, not in a dialog, so the failure stays on the same page while typing.
3. A **fix card**: root cause, type of cause, modify point, fix build, retest.
4. **One time line** in place of two tabs, a shorter report form, and the way back to the same filtered list with previous and next.

## 2. Pictures

| File (`defect-…`)    | Shows                                                               | Sizes                                          |
| -------------------- | ------------------------------------------------------------------- | ---------------------------------------------- |
| `tester`             | Detail as tester, resolved, waiting for the developer               | th 1440 (whole page), en 1440, th 1280         |
| `new`                | Lead with a new defect: main button is Assign                       | th 1440                                        |
| `resolve`            | Developer marks resolved: cause, type, modify point, comment        | th 1440                                        |
| `conflict`           | Same form, the lead sent the defect back meanwhile; text is kept    | th 1440                                        |
| `send`               | Send for verification when no build is newer than the fix           | th 1440                                        |
| `retest`             | Tester retests: steps beside the form, build, unit, OK / NG / later | th 1440, en 1440, th 1280, th 390 (whole page) |
| `retestwait`         | "Cannot test yet" with a reason                                     | th 1440                                        |
| `saved`              | After OK: closed, with Undo                                         | th 1440                                        |
| `reopened`, `refix`  | What the retest found; the next fix form opens with the old texts   | th 1440                                        |
| `scrolled`           | Slim bar after scrolling                                            | th 1440                                        |
| `rejected`, `closed` | The two ends, `closed` as a read-only role                          | th 1440                                        |
| `form`               | Report a defect from the NG step                                    | th 1440, en 1440, th 1280, th 390              |
| `formdup`            | The same when the step already has an open defect                   | th 1440, th 390                                |
| `list`               | "Waiting for me" with the pane                                      | th 1440, en 1440, th 1280, th 390              |
| `open`               | "Not closed" as the lead: state and assignee on every row           | th 1440, th 1280, th 390                       |
| `optionA`, `optionC` | Sketches that were not chosen                                       | th 1440                                        |

Not drawn: the Assign dialog (the shared one), "All" view, loading and error pages, Jira and exploratory rows.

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
2. **Head**: key, state, severity, priority, age, release, topic, title. Buttons: copy link, "แก้ข้อมูล Defect" (outline, no longer blue), more (Delete, for the lead).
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
| Developer       | The same as today; closing is question 2 below                                     |
| Manager, viewer | Read, compare, open run, copy link. No composer; the band says "You can only view" |

If the reporter has left or cannot write in the project, the turn goes to the lead. With no assignee, turn "Assignee" also goes to the lead. The fix details (cause, type, modify point) are edited by the assignee or the lead only; others do not get the button.

### Every action

| Trigger                | Rule                                                                                                                                                                              | Feedback                                                                      | Failure                                                                                   |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Assign… / Change…      | Existing Assign dialog; person or team required; a team means its lead                                                                                                            | Path moves, people card changes, toast with the name, assignee is notified    | Dialog stays, message inside                                                              |
| Start fixing           | One press                                                                                                                                                                         | Button shows a spinner, then the band changes. Wrong press: Other steps, Back | Band unchanged, toast with Try again                                                      |
| Mark resolved          | Form in the band. Cause, type, modify point required (2,000 characters, counted); build and comment optional. After a reopen the old texts are filled in                          | Form closes, fix card appears, focus goes to the band heading                 | First missing field gets focus and a message under it                                     |
| Send for verification… | Only the build is asked; builds of the defect's release, newest first. With none newer than the fix: a warning and "Ask for a build"                                              | Reporter and assignee are notified                                            | Testers, the lead and the manager may add a build (`manageBuilds`); a developer asks them |
| Retest result          | Nothing is chosen at first and Save is disabled. Build and unit filled in, changeable; "still seen x of y" beside the first report's figure. OK: note optional. NG: note required | Button says what happens: "Save OK and close" or "Save NG and reopen"         | Stays open with choice and note                                                           |
| Cannot test yet        | A reason is required (no unit, build not installed, other). The status does not change                                                                                            | Line in the time line; still waits for the reporter                           | Stays open                                                                                |
| Undo after OK          | 10 seconds, same person, only while nobody changed the defect since                                                                                                               | Back to Ready for Verification                                                | "Already changed, reopen it instead"                                                      |
| Reject… / Reopen…      | Reason required                                                                                                                                                                   | Reason becomes part of that step in the time line                             | Stays open                                                                                |
| Compare                | Existing comparison                                                                                                                                                               | Esc closes, focus returns                                                     | Missing picture: name and "cannot be opened"                                              |
| Add file or Ctrl+V     | Same types and size limits as today; paste works when no text field has focus                                                                                                     | Card with progress, then who and when                                         | Card stays red with reason, Try again and Remove                                          |
| Comment                | Ctrl+Enter or button; mention as today                                                                                                                                            | Appears on top of the list                                                    | Text stays in the box                                                                     |
| Up / down, K / J       | Neighbour in the view the page was opened from; keys do nothing while typing                                                                                                      | Band and title change, focus on the title                                     | At the end the button is disabled                                                         |
| Back link              | Same view, filters and sort, with this row selected; "n of N" stays as it was on opening, also after the defect left the view                                                     | Scrolls to the row                                                            | Opened from a link: goes to "Not closed", no "n of N"                                     |
| Edit                   | Today's form, with the same groups as the report form; also cause and modify point after Resolved                                                                                 | Old and new value in the history                                              | On a conflict each differing field shows both values                                      |
| Delete (lead)          | Confirm with key and title, says that comments and evidence go too                                                                                                                | Back to the list with toast                                                   | Dialog stays                                                                              |

Keys: `J` next, `K` previous, `C` comment, `E` edit, `Esc` closes the open form (asks if there is text). Typed text of the open form is kept in the browser per defect and user until saved, cancelled or signed out.

### States of the page

- **Loading**: head, band and two picture boxes as grey shapes of the final size, so nothing jumps.
- **Not from a run**: no step marker or run link; the failure card shows description, expected and actual. Expected or actual that is empty is left out, never a dash.
- **No picture**: the half shows only words; the actual half offers "Add picture" to those who may write.
- **No fix yet**: no fix card, because the band already says who works on it.
- **No comments**: only the composer and "Reported by …" in the time line.
- **Error**: the page shell with "Could not open this defect", Try again and Back. A failed time line does not hide the failure.
- **Not found or no permission**: the same neutral page for both, with Back to Defects.
- **Changed by someone else, form closed**: refreshed quietly on return to the tab. **Form open**: see `defect-conflict`. The message says who did what, when, with their comment; the text stays; the button reads "Confirm resolved". "Send as a comment instead" is offered beside it. If the assignee changed or the step is no longer allowed, only the comment is offered.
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
- **Duplicate check**: "This case has no open defect yet" (hidden on a phone). If one exists, a yellow box at the top of the form, at every width, names it with "Link the NG to it"; the footer button reads "Report as new".
- On a phone severity and priority come directly under the title.
- A picture of `scrolled`, `saved` and `retest` shows filled examples; the form itself opens with nothing preselected.
- After saving: the dialog closes, the step shows the key, and a toast offers "Open". If the save fails, everything stays. If one file fails, the defect is saved and that file is listed with Try again.
- Closing with changes asks first, as today.
- "New defect" from the list uses the same form without the run part; release and build are chosen by hand.

## 8. The way in from the list

- First view **Waiting for me**. Open critical defects that wait for this person stand in a first group of their own, above everything. Then groups by what to do: developer Fix again, Send for verification when there is a build, Fixing, Start; tester To retest, Rejected; lead To assign. Inside a group: severity, then oldest. The line above the list says exactly that.
- A row that waits for a build says whether a build newer than the fix exists ("1.1.7.36 came after the fix", or "No build after the fix yet").
- A run is always written with its plan: document number › run code. The topic number is part of the document number.
- Every other view shows state and assignee on each row, sorted by severity, then oldest. Managers and viewers open on **Not closed**, because nothing waits for them.
- One click selects a row and fills the pane: same turn, sentence and main button (blue only on your turn). Enter or double click opens the page.
- On a phone there is no pane. The address keeps the view, so the back link and "n of N" work after a reload.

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

**Weak points of the choice.** (1) At 1280x720 an open form pushes the pictures below the fold; the retest form therefore carries the steps beside it, with the step to watch marked. (2) The path takes a line although experts know it; it stays because it carries the dates, and on a phone it is reduced to "step 6 of 7". (3) The turn is a rule, not a fact; when it guesses wrongly, everybody can still act. (4) English "Ready for verification" wraps in the path; harmless.

**Size.** The page shows one defect, so the number of runs matters for the list, the neighbours and the duplicate check:

| Runs in the project | What happens                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 50                  | Everything may fit on one page of the list                                                                                                                        |
| 300 (like the data) | 36 open in the opening scope; Waiting for me has 12 for this developer. The list is paged as today                                                                |
| 3,000               | Neighbours and "n of N" must come from a query with the same filter and sort, not from a loaded list. Counts per view in one query. Closed defects only under All |

A time line longer than 20 entries shows the newest 20 and "Show older". A defect linked to more than 5 results shows 5 and "Show all".

## 11. Needs from API and database

**Database** (all of it needs a migration)

1. `defect_cause_types`: list per project, editable by the lead, seeded with the 8 types of A24-F4, plus one we propose: "No code change / cannot reproduce". Without it a developer must invent a cause for such a case. Project switch "root cause required", on by default.
2. `defect_fix_rounds`: defect, round, cause type, root cause, modify point, fixed by and at, fix build; retest result, build, unit, phone, seen, tried, by, at, note. One row per attempt. "Cannot test yet" entries are stored with their reason and change no status. Existing defects with a fix build get round 1 without a cause.
3. `defects.seen_count`, `defects.tried_count`, both optional.
4. Attachment origin: run case, step, original time, build and unit at that moment.
5. Comment linked to the step (transition) it was written with.
6. A notification kind "build asked for".

**API**

1. `DefectDTO`: `turn`, `mainStep`, `rounds`, topic, plan, linked results with build and unit. The server owns the turn.
2. Resolve takes cause, type, modify point, comment; a retest closes or reopens in one transaction; undo of that retest within its window (today's transitions have no way back from Closed to Ready for Verification).
3. Refuse `assigned` without assignee or team. Require a reason for reject and reopen. Only assignee or lead change the fix details.
4. Conflict check on edit as on the status step (409 with the current defect, who and the comment).
5. History as type and data, so the web writes the sentence in Thai or English.
6. `waitingFor=me` filter and count; neighbours within a filter and sort.
7. Open defects of a case and step, for the duplicate check; link an NG to an existing defect.
8. "Ask for a build": notifies the people with `manageBuilds`.

## 12. Build steps, in order

Each step can be released alone. S = small, M = medium, L = large.

| Step | Content                                                                             | Size | Needs                  |
| ---- | ----------------------------------------------------------------------------------- | ---- | ---------------------- |
| 1    | Safety: keep text on conflict, no Assigned without a person, conflict check on edit | S    | API 3, 4               |
| 2    | Band with turn and one main button; Assign on the page; new button names            | M    | API 1                  |
| 3    | Root cause, rounds, fix card, retest with build and unit, cannot test, Undo         | L    | Database 1, 2; API 2   |
| 4    | Failure card, facts once, one time line, send without a build                       | M    | Database 4–6; API 5, 8 |
| 5    | Shorter report form, how often, duplicate check                                     | M    | Database 3; API 7      |
| 6    | Waiting for me, list rows, neighbours, way back                                     | M    | API 6                  |

The counting rule (question 1) is decided before step 3, which stores what it counts.

## 13. Open questions

1. **Does an OK retest count for the release?** This replaces the earlier question "does it change the old NG". Recommendation: the old NG stays in the run and in the history, and the release counts the latest result. The exact rule is in `release-summary.md` section 5. It blocks coding of the gate and of step 3.
2. **May a developer close a defect?** Today the API allows it. Recommendation: no. Only a tester or the lead closes, after a retest, because closing takes a defect out of the release gate.

## 14. Reviews of 2026-12-28

Repaired: steps shown while retesting; retest stores build, unit and number of tries; "cannot test yet"; "edit" and "fix" have different buttons; the conflict message shows who, what and why, and offers a comment; duplicate warning on every width; severity under the title on a phone; critical group on top; state and assignee in rows; build hint; "เปิดซ้ำ"; "OK หายแล้ว"; Undo after OK; old texts, counter, comment and edit rights of A24-F4; send without a build; sent-back line with the earlier date; lists, rejected and slim bar drawn; 40 px controls on phones (measured on the retest, form, duplicate and list pages: no button, field or tick-box press area below 40 px).

Partly or not followed:

- "Show plan number **and topic** beside a run code": rows carry the document number, whose middle part is the topic. The topic name would not fit a row; it is in the head of the page.
- Button "แก้ข้อมูลการแก้" for the fix card: "แก้รายละเอียด" is shorter and the card is already titled "การแก้ไข".
- A picture of a Jira or exploratory defect: not drawn, because the sample data has neither. Section 6 says what the page does without a run.
- The extra cause type is proposed, not drawn: the list of 8 is an agreed choice (A24-F4) and the owner may refuse it.
