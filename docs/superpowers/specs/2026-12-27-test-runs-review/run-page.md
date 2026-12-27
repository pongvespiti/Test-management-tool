# Run page review (Test runs menu, part 2)

Review only, nothing here is approved and no application code was changed. Judged from the running
review copy (production build of commit ebcbe6f) and the source. Pictures: `img/run-*.png`.
File names without a folder are in `apps/web/src/features/runs/`.

**Verdict of this part: not ready for the pilot as it is.** The working model is right (list beside
case, step table, keys, defect from a step), but recorded work can be lost or silently skipped
(4 Critical), and on the approved layout the work area is too small on 900 and 720 px screens.

- Tested: big run 2811 (400 cases), a copy of it for writing tests, a text run (23 cases), small run, runs with
  23 environment values, no tester, long code, overdue, completed plan. TH and EN, 1440x900 and 1280x720, as tester, lead, manager, developer and viewer (admin not opened).
- The copies, their defects, files and one saved divider width were removed again. LARGE is back to 2,999 runs and 318 defects.
- Tests ran in Chromium driven by a script. Clicks are counted in the real layout: a target outside the visible
  area costs mouse wheel turns of 300 px.

## 1. Task counts

| Task | Keyboard | Mouse, 1440x900 |
| --- | --- | --- |
| 10 OK in a row, cases with 6 to 14 long steps | 20 keys, 0 scroll | 20 clicks + **95 wheel turns** |
| 10 OK in a row, text cases (no steps) | 20 keys | 20 clicks + 7 wheel turns (5 at 1280) |
| A whole section OK at once with the bulk bar | none | 3 clicks (17 cases) + 2 wheel turns |
| One NG with note, picture and defect | 1 typed note | 6 clicks + 1 file choice + 13 wheel turns (same at 1280) |
| Next untested case | no key | 1 click on "Untested" in the summary, then Save & next stays on untested cases |
| Change the tester of the run | none | 4 clicks (lead or tester only) |
| Assign 17 cases to another person | none | 5 clicks |
| Manager: read one NG and its defect | none | 3 clicks + 9 wheel turns |

## 2. Times with 400 cases (median; shared machine, so compare, do not quote)

| What | ms | Samples |
| --- | --- | --- |
| Open the page to first case row / case shown | 441 / 453 | 6 |
| J to the next case shown | 59 | 9 |
| Filter by result | 17 | 5 |
| Save to "Saved" | 129 | 5 |
| Run report open | 818 and 1,022 | 2 |

The case list answer is 3.5 MB of JSON before gzip (indented by the test helper, so somewhat less on the wire).
Speed is **not** a problem at 400 cases.

## 3. Findings

### Critical

**RUN-C1. A typed note is lost when Save does not reach the server and the page goes away.**
- What happens: type an Actual result, press Save or Save & next.
  - Session expired: login page, and after signing in the text is gone (tested with Save and with Save & next).
  - Offline, or a slow save, and the tab is closed before the answer: gone (3 of 3 variants: slow Save, offline Save, offline Save & next).
  - Server error 500 with the page still open: the text is kept.
- Cause: the draft is removed from the browser as soon as the save **starts**. The row is changed at once
  (`services/runs.ts`, `useSetResult` onMutate), so draft and "saved" look equal and `use-result-form.ts:176` deletes the draft.
- Who: testers. A session ends after 12 idle hours by default, so "note typed in the evening, saved next morning" is a real case.
- Principle: never lose user input; error recovery.
- Suggestion: delete the draft only after the server has answered; keep it on 401 and network errors.

**RUN-C2. With the Thai keyboard layout the result keys do nothing, and Enter then skips the case.**
- What happens: O, C, N, B, T, A and J, K are read as characters (`run-page.tsx:384,403`). With a Thai layout O gives another
  character. O + Enter five times: 0 saved, 5 untested cases passed, no message.
- The step keys 1, 2, 3 and Shift+1 read the physical key and work (`step-flow.ts:7`), so the page is also inconsistent.
- Who: every tester who has just typed a Thai note.
- Principle: visibility of system status; consistency.
- Suggestion: read the physical key (`e.code`) for all shortcuts, as the steps do. Also see C3: Enter must not pass an untested case silently.

**RUN-C3. "Mark all OK" then "Save & next" saves the case as Untested.** (`run-05-mark-all-ok.png`)
- What happens: 13 of 13 steps OK, press Save & next. The request says `status: untested`, the page moves on, no message.
  The line "suggested result OK, highlighted below" is under all the steps, off screen.
- Who: testers; the lead sees work missing from Executed.
- Principle: match with the user's intent; error prevention.
- Suggestion: keep the owner's decision that the person confirms the case result, but put it in the save bar: when all steps are
  judged, show "Suggested OK: Save as OK & next". Enter on a case without a result shows one short message and stays;
  J stays the key for "skip".

**RUN-C4. Bulk "Set result" overwrites existing results without a question or an undo.** (`run-07-bulk-bar.png`)
- What happens: 17 selected cases, 10 of them already OK or NG, became NG in 3 clicks. The box in the table head selects all 400.
  `run-bulk-bar.tsx:71` has no check; "Remove" beside it does ask. Old results stay in the history of each case, so repair is by hand, case by case.
- Bulk NG asks for no note, although an NG step does.
- Who: testers and leads; the numbers of the report change at once.
- Principle: error prevention; undo.
- Suggestion: if some selected cases have a result, ask "10 of 17 already have a result": **Only the 7 untested** (default) / Overwrite all / Cancel,
  and give the success message an Undo.

### Major

**RUN-M1. The work area starts under the fold and is only 520 px high.** (`run-01-open-1280.png`, `run-02-best-position-1440.png`)
- Measured: the list and case panel start at y = 553 (1440x900) and 556 (1280x720). On opening, 347 px and 164 px of them show:
  2 and **0** case rows, no step, no save bar. Completed plan: y = 640. 23 environment values open: 745. Defects card open: **955**, and that card stays open for every run (saved per browser, `run-defects-card.tsx:15`).
- After scrolling by hand the panel is still 520 px (`MIN_WORK_H`, `run-page.tsx:76,352`), because the height is calculated from the position before scrolling. At 900 px, about 310 px of the window stay empty and still no step row is visible.
- Who: everybody, most of all testers on 1280x720 notebooks, on every opening of a run.
- Principle: visual hierarchy, main task first; Fitts.
- Owner decision: the approved v5 picture keeps this stack of cards. It is a full-page picture, so it never showed the fold.
  Expanded view v7 (planned) solves it for people who switch to it. The normal view stays as measured. A27 (planned, environment as labels) would add height here if it is put on top of the stack.
- Suggestion: section 5.

**RUN-M2. The page can be scrolled into a long empty area.** (`run-03-empty-scroll-1440.png`)
- Measured: page height 4,456 px at 1440 and 6,420 px at 1280, although the content ends at 1,121 px. Scrolling the page (not the panel) ends in a blank screen without a way back but scrolling.
- Cause: the hidden button texts (`step-result-buttons.tsx:53`) and file inputs (`step-evidence.tsx:34`) are placed relative to the page, because the scrolling panel (`run-page.tsx:621`) is not their reference box. The longer the steps, the longer the empty area.
- Who: everybody who scrolls with the pointer outside the panel. Principle: aesthetic integrity, user control.
- Suggestion: make the panel (and the drawer) `relative`. One word of code; add a test on page height.

**RUN-M3. The case result buttons sit under all the steps.**
- Measured: 3,539 px (1440) and 5,503 px (1280) below the top of the panel for a 10-step case. 95 wheel turns for 10 OK cases by mouse. The save bar is always visible but has no result.
- Who: testers using a mouse, on every case with steps. Principle: Fitts; put the most used control where the eye is.
- The approved expanded view v7 has the six buttons in the bottom bar. The normal view does not.
- Suggestion: use the same bar in the normal view (short buttons O C N B T A at 540 px width) and drop the copy in the Result tab. No information is lost.

**RUN-M4. Step text is squeezed into 114 to 180 px.** (`run-04-steps-1280.png`)
- Measured: Action 180 / Expected 237 / Result 172 px at 1440; 114 / 207 / 172 at 1280. One long step is up to 393 and 633 px high, so a single step does not fit the 520 px panel. The three buttons take 172 px in every row, on all lines of the text.
- The approved v5 picture stacks Expected under Action in the normal view; the built table uses the columns of the expanded view.
- Who: testers. Principle: readability, line length 45 to 75 characters.
- Suggestion: under about 700 px panel width, build the stacked row of v5: number and buttons on the first line, Action and "Expected:" below at full width.

**RUN-M5. A link to a case, and a reload, open the case but leave the list at the top.** (`run-06-deep-link-list-top.png`)
- Tested with case 83, 251 and 391 and with reload: the case is right, list scroll = 0, the open row is not on screen. After J or K it is right. The automatic first untested case is right too.
- Likely cause: `run-case-list.tsx:129` marks the scroll as done before the long list has its height (from the source, not proven).
- Who: everybody who comes from a defect or a copied link, or who reloads. Principle: orientation, "you are here".
- Suggestion: scroll once the list has its full height.

**RUN-M6. There is no "next untested" and no place in the run.**
- Save & next goes to the next row, tested or not (`run-page.tsx:283`). After a break or when two people share a run, the tester passes finished cases one by one. Nothing says "case 71 of 400". J and K have no buttons; the key hint is in the Result tab under the steps.
- What works: the "Untested" chip in the summary, 1 click, and then Save & next stays inside it.
- Who: testers on long and shared runs. Principle: recognition over recall; flexibility.
- Suggestion: in the panel head: Previous / "71 of 400" / Next, and a "Next untested" button with key U. v7 (planned) already has Previous, "Case 7 of 10" and Next in its top bar; bring it to the normal view and add "next untested" to both.

**RUN-M7. One failed background request replaces the whole page.** (`run-12-page-replaced.png`)
- After a save the page reads the run again. When that fails (503, three tries, 3.0 s) everything becomes "Something went wrong / Try again / Back to test plans", although the data is still in memory (`run-page.tsx:111`; the case list has the same pattern).
- "Try again" brings the case back.
- Who: everybody, at each restart of the server or a short network problem. Principle: graceful degradation.
- Suggestion: full error only when there is no data; else keep the page and show a thin "Could not refresh, retrying" line.

**RUN-M8. Offline results look saved.** (`run-08-offline-shows-ok.png`)
- Five results recorded offline: rows show OK with no mark and no message for the 12 s watched, the server had none of them. They were sent when the network returned, if the tab stayed open (if not: C1).
- After an ordinary save error the message goes after 8 s and only a small blue dot in a 400-row list is left. Nothing tells how many cases are unsaved.
- Who: testers in the lab with weak Wi-Fi. Principle: visibility of system status.
- Suggestion: row mark "Saving…" until the answer; one line over the list "3 results not saved yet · Show · Try again", which filters the list to them.

**RUN-M9. Fast typing puts a result on the previous case.**
- A result key pressed before the next case is drawn goes to the case just left, as an unsaved change; Enter then passes the new case.
- Measured: with the processor slowed four times, 7 of 10 results (250 ms between keys) and 5 of 10 (400 ms) were lost, and 4 to 5 saved cases carried a wrong draft. At full speed one run lost 2 of 10 at 120 to 150 ms and later runs lost none from 100 ms.
- Who: fast testers on slow PCs. The slow-PC number is simulated; not checked on a real lab PC.
- Principle: predictable response, mode errors.
- Suggestion: send keys to the case that is selected, not to the form still on screen: hold them until the new form is ready, and close the old form when Save & next is pressed.

**RUN-M10. Success messages cover Save & next.** (`run-09-toast-covers-save.png`)
- "BUG-320 reported." and "17 cases …" appear exactly on Save and Save & next at both sizes for 3.5 s (`components/ui/sonner.tsx:10`, bottom right), errors 8 s. That is right after logging a defect, when the next action is Save & next.
- Suggestion: on this page show messages at the bottom left or above the bar.

**RUN-M11. The divider can hide every case title, and the filters take half the list.** (`run-10-divider-min.png`)
- At the allowed minimum (25 %, 282 px at 1440) the Title column has no width: only ID and result are left, and the filters wrap into 6 rows. At the default width the six filters take 3 rows (149 px of 520). The other columns take 264 px (`run-case-list.tsx:178-181`).
- The width is saved per person, so the broken state comes back.
- Who: testers who want a wider case panel, which M4 invites. Principle: constraints; progressive disclosure.
- Suggestion: under 380 px stack ID and result over the title (as in v7); keep Search and Result visible and put Assignee, Priority, Tag and Section behind "Filters (n)" with chips, the same one-line bar as the run list. "Anyone" and "Any tag" should carry their names like "Result: All".

**RUN-M12. A case can be NG with no reason.**
- N, Enter on a step case: saved as NG, no text, no message. The field itself says "What happened? (required for NG)". An NG **step** without a note is refused; an NG case and a bulk NG are not.
- Who: developers and leads who must ask the tester later. Principle: consistency, error prevention.
- Suggestion: owner decides: require text or a linked defect for NG, or change the hint to "recommended".

**RUN-M13. The run report is 97 to 102 A4 pages for 400 cases, and the NG details come after the full case list.**
- Measured: 97,320 px high; the 400 "Test instances" start at 1,997 px and the 46 NG / Blocked / OK with condition details at 31,887 px. No link in the document (0), no table of contents, defects are not links, and the test plan and list are only reachable through "Back to run".
- Who: managers, executives, viewers. Principle: inverted pyramid.
- Suggestion: details of NG and Blocked before the full list; jump links on screen; an option "summary and problems only". Keep all data.

**RUN-M14. A manager cannot give the run to somebody here.**
- The manager sees only Test run report and Excel, the same as a viewer. The right to assign a run exists (`assignRunSchema`, "managers and leads, who cannot edit runs") but only the Team page uses it. Roles that only read get no explanation; the notice exists only for a completed plan.
- Who: managers, on overdue runs and runs without a tester. Principle: act where the information is.
- Suggestion: "Give to…" beside the tester name for managers and leads (person and due date).

### Minor

| Id | What | Evidence | Suggestion |
| --- | --- | --- | --- |
| RUN-m1 | Only looking at an untested case for 3 s or more leaves the "Unsaved changes" dot (it is only time), so real unsaved results cannot be told apart. | `drafts.ts` settleDraft; 2 cases viewed for 4.5 s left 2 drafts | Keep the time, but no dot for time only |
| RUN-m2 | With rows ticked, B changes the **open** case, while the bulk menu shows the same letters. | `run-bulk-bar.tsx`, tested | Hide the letters in the bulk menu, or make them act on the ticked rows |
| RUN-m3 | Edit test run: Esc or X throws typed text away without asking (the defect dialog asks). The dialog has no Build field, while the edit form of the plan page has one, so there are two different edit forms. | `dialogs/edit-run-dialog.tsx`; `features/plans/run-forms.tsx:89,143` | One form, with Build and the close question |
| RUN-m4 | Tester menu lists all 27 members, viewers and developers included, without search. Bulk Assign has search and hides viewers. | Edit test run, New test run | Same picker in all three |
| RUN-m5 | English left on the Thai page: "Suggested: NOT PASS", "(No section)", "Test ID", "Tester"; in the report the labels of the information table and "(suggested: …)". | `run-header.tsx:315`, `run-case-list.tsx:276` | Send them through the translation |
| RUN-m6 | In Thai the unsaved dot is cut off at the edge of the list, because "ยังไม่ทดสอบ" fills the 98 px column. | small run and text run at 1440 | Dot in front of the ID |
| RUN-m7 | ↓ in the case list moves the step, not the case, when the case has steps, even when the list has the focus. | tested; `run-page.tsx` onKey | Arrows follow the focus |
| RUN-m8 | Back from a defect keeps the case but opens the Result tab again and the panel at the top. | tested | Keep the tab in the address |
| RUN-m9 | "Due … (overdue)" is plain grey text in a long line, and the tester who records is not warned when the run belongs to somebody else. | `run-header.tsx`; runs 2206, 2224 | Red "Overdue 11 days" label; person chip for the tester |
| RUN-m10 | Breadcrumb goes to Test plans while the menu marks Test runs; there is no link back to the list (Back does it in one press). | all pictures | "Test runs › doc no. › code" when opened from the list |
| RUN-m11 | Drafts are kept per browser and run, not per person: on a shared lab PC the next person would get the other one's unsaved values. Source only, not reproduced. | `drafts.ts:100` | Add the user id to the key |
| RUN-m12 | For managers and viewers the page opens the first **untested** case, which has nothing to read. | tested, run 2811 | Open the first NG for roles that only read |
| RUN-m13 | Type, priority, "·", then a two-line path that starts with the suite name already in the header; titles go to 6 lines at 1280. The first step starts 476 to 580 px below the top of the panel (panel: 520 px). | `case-header.tsx:15` | Leave the suite name out of the path; let the head shrink to one line while scrolling |

## 4. Good, keep it

- List and case side by side, with the width remembered per person. Below 1,200 px the case opens in a full-height drawer that works well.
- Keyboard flow: 2 keys per OK case and an instant move to the next one (59 ms). The list draws only visible rows; 400 cases feel like 20.
- Steps table: current step, 1 / 2 / 3, Mark all OK with Undo, judged steps collapse, NG asks for a note in place. Physical keys, so it works in Thai.
- Defect from an NG step: title, steps, failed step, build, release and evidence are filled in; it asks about files when you leave.
- Unsaved text survives another case, reload, leaving the page and Back (before Save is pressed, see C1). Five tabs with counts and an "unsaved" strip.
- Summary legend is also a filter with counts. All filters and the open case are in the address, and moving through cases does not fill the Back history.
- Timers: start by themselves, pause for the whole run, waiting time apart.
- Completed plan: clear lock notice that says who can reopen it; no edit controls left. Read-only roles saw no dead buttons.
- Report view with one Print button and an Excel file; it opens in about 1 s.
- No console errors and no failed requests in normal use on any run or role.

## 5. Options for the main layout problem (M1, M3, M6)

Heights are calculated from the measured parts, not drawn or built yet.

| | A. One-line run strip | B. Run information as tabs | C. Only the planned expanded view v7 |
| --- | --- | --- | --- |
| Idea | Title row, then one line: status, progress, Executed, Judgement, Time, Defects (8), Environment (4). Each opens its full card as an overlay or below | Cases / Environment / Time / Defects / Summary tabs; Cases fills the window | Normal view unchanged, tester presses F |
| Work area starts at | about 190 px | about 230 px | 553 px normal, about 75 px in v7 |
| Work area at 900 / 720 | about 660 / 480 px | about 620 / 440 px | 520 / 520 px (347 / 164 visible) normal |
| For | Every number stays in view; no new place to learn; helps all roles | Room for A27 with 12 to 23 values and a full defects table | Already approved; best for long testing sessions |
| Against | Cards need a compact form; differs from the v5 picture | Environment is not visible while testing without a click | Managers, viewers and quick visits keep the problem; one more key to know |

**Recommended: A for the normal view, and build v7 as planned.** Use the same bottom bar (result buttons, suggested result, Save & next)
and the same Previous / position / Next in both, so they are one component. A also gives A27 its place: pinned values in the strip, the rest behind "+N".
The height must be calculated from the space really left (no fixed 520 px), and the open cards must not be remembered open for all runs.

Suggested order: (1) C1 to C4, M2, M5, M7, M9, M10: small repairs without a design question, except that C3 and C4 need a yes to the wording;
(2) result buttons in the bar, position and next untested (M3, M6, M8); (3) strip, stacked steps, filters (M1, M4, M11); (4) report order and manager action (M13, M14).

Questions for the owner: M12 (is text required for an NG case?), the C4 default, and M1, because it changes an approved picture.

## 6. Already planned, not reported as new

Expanded view v7 (full screen, F), picture compare F2 (V), environment display A27, stacked v5 rows are approved. Findings above only say what the plans do **not** solve.

## 7. Limits

- No signed run in the data: what a signature locks was not tested. A completed plan was.
- GUI-test suites use the older panel (`run-case-detail-legacy.tsx`); it was not opened. JUnit upload, Log time and the "welcome back" question were read or seen, not measured.
- Screen reader, real zoom, a real Thai keyboard and real slow PCs were not used; keys were sent as a Thai layout sends them.
- New test run was opened only up to the form (686 px high window, 1,106 px of content at 1280x720, 24 open plans in the list); the role and list parts cover it.
- Long texts, repeated titles and section names that repeat the suite name come from the seed.
