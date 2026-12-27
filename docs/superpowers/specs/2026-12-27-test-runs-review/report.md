> Review only, waiting for the owner. Nothing here is approved and no application code was changed.
> Evidence, file references and measurements: `findings.md`. Sketches: `options/` (throwaway, tag "ร่าง ยังไม่อนุมัติ").

# Test runs: UX/UI review (list of all runs and the run page)

Reviewed: the running app (commit ebcbe6f) and its source, with 8, 300 and 2,999 runs and one run of 400 cases, as lead, manager, tester, developer, viewer and administrator, at 1440x900 and 1280x720. Whether a real project reaches 3,000 runs is not known; 300 is the likelier size.

## A. Overall verdict

**Does not pass yet (ไม่ผ่าน), only because of 4 Critical findings about saving results. Once they are repaired: pass, but should be improved (ผ่านแต่ควรปรับปรุง).** Critical 4, Major 13, Minor 24.

| Part             | Verdict                      | In one sentence                                                                              |
| ---------------- | ---------------------------- | -------------------------------------------------------------------------------------------- |
| List of all runs | Pass, but should be improved | Good at tens of runs, usable at hundreds, an archive rather than a work tool at thousands    |
| Run page         | Does not pass yet            | The working model is right, but a result can be lost, left out or overwritten without a word |

- The Critical repairs are small or medium and need no new layout. The menu does not need a redesign.
- Speed is not the problem: 2,999 runs and 400 cases both work.

## B. What is good and must stay

**List**

- One-line filter bar with counts and removable chips. Search, filters and page are in the address, so a view can be shared, and Back returns to the same place.
- Topic and sub topic headers show totals of the whole group, also when a page cuts it.
- Columns can be hidden and pinned, rows can be normal or compact. No sideways scrolling in normal rows.
- The result bar always has text beside it. One clear primary button, which viewers do not see.

**Run page**

- List beside case, width remembered per person. Two keys for an OK case, and the next case is there at once.
- Steps with keys 1 / 2 / 3, "Mark all OK" with Undo, a defect already filled in from an NG step.
- The legend of the result bar is also a filter. Timers start and pause by themselves. A completed plan is clearly locked.
- Unsaved typing survives a reload and a change of case (the loss in C1 starts only when Save is pressed).
- Every result keeps its history, so wrong or overwritten results can be repaired by hand.

**Both:** the server enforces the rights, and the numbers agree with the database, Team and Schedule.

## C. Problems

### Critical (4): test work is lost, not counted or overwritten, and nobody is told

| #      | What happens                                                                                                                                                                                                              | Who is hurt                                                                 |
| ------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **C1** | **A typed note is lost when saving fails.** "Save & next" with a server error lost the text 6 of 6 times; also with an expired session or a closed tab while offline. The draft is deleted before the server has answered | Tester                                                                      |
| **C2** | **With the Thai keyboard layout the result keys do nothing, and Enter then passes the case.** 5 cases: 0 results saved, no message                                                                                        | Tester who has just typed a Thai note                                       |
| **C3** | **"Mark all OK", then "Save & next", leaves the case Untested.** The suggested result is out of view below the steps                                                                                                      | Tester; Lead and Manager read too low a progress                            |
| **C4** | **A page that was open for a while overwrites a colleague's result.** B still sees "Untested", presses OK, and A's NG or Blocked with its note is replaced. B gets no message                                             | Testers who share a run; Lead and Executive, because an NG can turn into OK |

### Major (13): a main task is slow, misleading or risky

| #       | Where | What happens                                                                                                                                                                                                    | Who is hurt                                   |
| ------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| **M1**  | Run   | The work area starts at y = 553 (1440) and 556 (1280) and is 520 px high. On opening, 2 and 0 case rows are visible, no step and no save bar                                                                    | Everybody                                     |
| **M2**  | Run   | The mouse wheel carries the page 3,300 px or more into empty space; the panel leaves the screen                                                                                                                 | Everybody with long cases                     |
| **M3**  | Run   | The six result buttons are below all steps (3,563 px down at 1440). No "71 of 400", no "next untested"                                                                                                          | Testers with a mouse; long runs               |
| **M4**  | Run   | Bulk "Set result" replaces existing results in 3 clicks, without a question or Undo                                                                                                                             | Tester, Lead                                  |
| **M5**  | Run   | Very fast result keys are lost on a slow computer, rarely stored on the wrong case                                                                                                                              | Fast testers on old PCs                       |
| **M6**  | List  | "What needs action?" cannot be asked: no run state, Overdue, No tester, Release or sort. "Status" is the plan's: 44% of the "In progress" runs are fully tested. "This release (1.1.8)" shows 469 runs of 1.1.7 | Lead, Manager, Viewer, Executive              |
| **M7**  | List  | "Collapse all" leaves one line of 26 topics and still says page 1 of 120. Next leaves you at the bottom                                                                                                         | Lead, Manager, Viewer from about 100 runs     |
| **M8**  | List  | Only 2 to 4 full rows fit in the first screen; compact rows drop due date, "overdue", scenario and tested count, and at 1280 push Judgement off the screen                                                      | Lead, Manager                                 |
| **M9**  | List  | Search needs one exact phrase: "RUN-34 08-056" finds 0. Topic, build and tester are not searched                                                                                                                | Everyone from about 50 runs                   |
| **M10** | Both  | Handing out follows different rules: a viewer can be made tester, a manager can assign on Team but not on the run page                                                                                          | Lead, Manager, and who gets work he cannot do |
| **M11** | Run   | Re-run keeps the old build and does not say so, so a re-test is counted for the old build                                                                                                                       | Tester; everyone who reads numbers per build  |
| **M12** | Both  | Esc closes New test run and Edit with everything typed, no question; the Create button is out of view                                                                                                           | Lead, Tester                                  |
| **M13** | Run   | Offline results look saved; one failed refresh replaces the whole page with an error                                                                                                                            | Testers on weak Wi-Fi                         |

### Minor (24)

Listed with their evidence in `findings.md` section 6. The ones worth doing early: drafts are kept per browser instead of per person (m1, together with C1), a copied link leaves the list at the top (m5), messages cover the save buttons (m6), "Pass rate 100%" beside untested cases (m4), giving cases to someone sends no message (m2).

### Known and decided, not new

- **Approved but not built:** expanded view v7, picture compare F2, environment display A27, stacked step rows of run page v5. The built step table leaves 114 px for Action at 1280; the approved v5 rows already solve that.
- **Decisions that cost something at scale (said openly):** the v5 picture keeps the stack of cards above the work area (M1); "newest change first" (X49) does not count a recorded result as a change (M6); pages count runs (X50), so an open list never shows all topics (M7); board 2A has no result filter, so the 433 runs with NG cannot be listed.

## D. Suggestions with reasons

| Problem     | Suggestion                                                                                                                                                                                                             | Why this way                                                                          |
| ----------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| C1, m1, M13 | Delete a draft only after the server's answer; keep drafts per person; a "Saving" mark and "3 results not saved yet · Show · Try again"; a full error page only when there is no data                                  | Never lose input; show the true state                                                 |
| C2, M5      | Read the physical key for all shortcuts; hold keys until the new case is on the screen                                                                                                                                 | The step keys 1 2 3 already work this way                                             |
| C3          | In the always visible bar: "ผลที่แนะนำ: OK" with "บันทึกเป็น OK และถัดไป". Enter without a result says so and stays; J skips                                                                                           | The approved picture has the person confirm; now the confirmation is where the eye is |
| C4          | Load the case again when it is opened. The save says which result it saw; if it changed, ask "Keep it / Replace it"                                                                                                    | An NG must never turn into OK unseen                                                  |
| M1, M3      | Work area right below the title, result buttons and position always visible (section E, run page)                                                                                                                      | The main task first; no information removed, only folded into one line                |
| M2          | Anchor the hidden inputs to the panel; a test on the page height                                                                                                                                                       | Very small repair, large relief                                                       |
| M4          | "10 of 17 already have a result": only the untested ones (default) / replace all / cancel; plus Undo                                                                                                                   | Slow repair, cheap question                                                           |
| M6          | Quick views with counts (all, mine, not finished, overdue, no tester), run state on each row, Release as "one or several", sort by due date and by last result, "Status" renamed "Plan status", remove the date preset | Same words and parts as the approved Team page and Defects                            |
| M7          | "Collapse all" shows every topic with totals; after Next go to the top; keep folds; column titles, topic and sub topic stay in view                                                                                    | The totals already arrive from the server                                             |
| M8          | Two-line rows with a release chip; names cut with a tooltip; compact rows keep due date, "overdue" and tested count and fit at 1280; new columns start switched off                                                    | About twice as many runs per screen with the same facts (measured in section E)       |
| M9          | Every typed word must match somewhere; also topic, build and tester                                                                                                                                                    | Run codes repeat between plans, so people type code + plan                            |
| M10         | One server rule (active tester or lead of the project), one list of people, the Team page's assign dialog also here                                                                                                    | Same action, same rule everywhere                                                     |
| M11, M12    | One shared Re-run form and one shared Edit form with Build; "Same build as before" when unchanged; the close question other forms have; buttons fixed at the bottom; plan filled in from the filter                    | Reuse of what exists                                                                  |

### Your questions, one by one

**1. Overall**

- _Layout and hierarchy?_ List: good. Run page: the information stack pushes the work out of view (M1).
- _Easy to understand and start?_ Yes for a first run. The risk is silent: the page moves on although nothing was saved (C2, C3).
- _Too many elements?_ On the run page six equal header buttons and three cards above the work. Fold them, do not remove them.

**2. Data table**

- _Readable with many columns?_ Yes with today's six. The space is spent on height, not on columns.
- _Widths?_ ID is too narrow (long scenarios wrap to 8 lines), Tester too wide.
- _Long text?_ Always in full: run code, plan number, due date and "overdue", tested count, state. Cut with a tooltip: scenario (one line), plan title, tester name. In full on the run page.
- _Sticky header or columns?_ Sticky filter bar, column titles and current topic: yes. Sticky first column: only when someone switches on more columns than fit; the pins exist already.
- _Horizontal scroll?_ Avoid it. Compact at 1280 has it today and should lose it.
- _Column visibility and customising?_ Show/hide and pins exist and are enough. Release and last result fit into the two-line rows; other new columns (remaining time, typed tested date) start switched off. Free widths are not needed now.

**3. Functions**

- _All buttons or grouped?_ List: right as it is. Run page: Edit and Report visible, the rest behind "เพิ่มเติม"; the pause and log-time actions belong to the timer.
- _Primary and secondary clear?_ List yes. Run page no: six equal buttons, and the real primary action, saving, is out of view.
- _Row actions?_ Keep "⋯" and add Report and Re-run. One visible "มอบหมาย" only where a tester is missing.
- _Duplicates?_ Two Edit and two Re-run forms (M11), and row menu entries that repeat links of the row (m18).

**4. Search and filter**

- _Convenient?_ The bar is. The search is too strict (M9) and the most needed filters are missing (M6).
- _Many filters?_ Quick views visible, everything else behind "+ ตัวกรอง". No separate advanced form.
- _Saved filters?_ Not now. The address already holds a view. Saved views later, as decided in X50.

**5. Navigation and workflow**

- _Access and page changes?_ Back works. Next should go to the top (M7).
- _Too many clicks?_ Recording by keyboard: no (2 keys). By mouse: 95 wheel turns for 10 cases (M3).

| Role                                           | Supported today?                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| Tester                                         | Fast, but not safe (C1 to C4). My work leads to the right run                                                                        |
| Lead                                           | Can do everything; cannot list late or ownerless work here (M6)                                                                      |
| Manager / Project Manager (one role in TMT)    | Same gap; sees a late run but cannot assign from the run page (M10)                                                                  |
| Executive, Authorized Viewer (the viewer role) | Can read everything and change nothing. Has no Team page, so the list is the only place to see late work, and it cannot show it (M6) |
| Developer                                      | Gets from a defect to the run and back in one click                                                                                  |

**6. Scalability**

- _Tens to thousands?_ Tens good. Hundreds: search, filters and tall rows slow people down. Thousands: works technically, but only with filters; no overview.
- _More columns and functions later?_ At 1280 only about 100 px are free, so every new column squeezes the names. On the run page every new card pushes the work further down.
- _A way without complexity?_ Yes: a folded overview with totals, filters with counts, two-line rows, one strip for run information. All of these patterns already exist in TMT.

## E. Design options compared

The sketches are throwaway pages with the app's colours and fonts and made-up data. The sums are checked by script (`options/data.cjs`): 300 runs, 230 in 1.1.7 and 1.1.8, of which 114 done, 63 in progress, 53 not started, 13 overdue, 19 without a tester. **[M]** = measured in the sketch or in the running app; **[Est]** = my estimate.

### E1. List of all runs (M6, M7, M8)

|                                                    | A. Topic table, made answerable                                                                                   | B. Queue by urgency                                                                                                                                                       | C. Topic x release                                                                 |
| -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Pictures                                           | `list-A.png`, folded `list-A2-overview.png`, 1280 `list-A-1280.png`                                               | `list-B.png`                                                                                                                                                              | `list-C.png`                                                                       |
| Idea                                               | Today's list plus quick views, release choice, run state and two-line rows. "ย่อทั้งหมด" becomes the overview     | Every run stands in exactly one group: overdue, no tester, due in 7 days, waiting for judgement, later, judged                                                            | Each topic is a row, each release a column; a click on a cell opens its runs below |
| Full run rows on the first screen, 1440 / 1280 [M] | **9 / 6** (today, 300 runs: 4 / 2)                                                                                | 9 / not drawn                                                                                                                                                             | 4 with one cell open / not drawn                                                   |
| All topics on one screen                           | Yes, folded: 12 topics and a total at 1440 [M]. More topics (26 in the large project) or 1280 need a short scroll | No, topics disappear into the rows                                                                                                                                        | About 10 to 12 topics; needs scrolling when one is open                            |
| "What is late?"                                    | 1 click, count visible                                                                                            | **0 clicks**                                                                                                                                                              | Count per topic 0 clicks, list 1                                                   |
| "How far is topic X in both releases?"             | 1 click (fold), one sum for both                                                                                  | Filter first                                                                                                                                                              | **0 clicks**, releases side by side                                                |
| At 1,000 runs and more                             | Good: fold, quick views, pages as today                                                                           | Good for open work; the "judged" group grows for ever. A late run without a tester stands only under "overdue", so the "no tester" group says 17 while the button says 19 | Good: grows with topics and releases, not with runs                                |
| Best for                                           | Everybody; Lead and Tester daily                                                                                  | Lead in the last weeks of a release                                                                                                                                       | Manager, Executive, Viewer                                                         |
| Costs                                              | One more line of buttons to learn                                                                                 | Departs from X49 (newest change first) and breaks the topic order that the test report and the Team page use                                                              | Two steps to every run; room for about 3 releases at 1440; repeats part of Reports |
| Work [Est]                                         | Medium, web + API                                                                                                 | Medium, web + API                                                                                                                                                         | Large, web + API                                                                   |

**Where today's information goes**

| Information                                                    | A and B                                                                                   | C                                  |
| -------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | ---------------------------------- |
| Run code, build, plan number, plan title and status            | On the row, title cut with a tooltip                                                      | Same, after a click on a cell      |
| Scenario                                                       | One line on the row, full text in the tooltip and on the run page                         | Same                               |
| Tester, due date, tested count, pass rate, judgement           | On the row; "overdue" also in words                                                       | Same                               |
| Results                                                        | Bar and words, **NG and blocked first** so that they are never the part that is cut       | Same; total per cell in the matrix |
| Tested date (typed by hand)                                    | Row shows the date of the last recorded result; the typed date is a column under "มุมมอง" | Same                               |
| New: release, run state, days overdue, date of the last result | On the row                                                                                | Same                               |

**Ideas looked at and rejected**

- Topic list at the left: takes about 220 px, and 1280 has none to spare.
- Preview pane beside the list: the run page is one click away, and the table would lose half its width.
- Large number tiles on top: cost about 80 px and repeat the Dashboard.
- Board with columns by state: the Kanban board was already decided against, and it shows few runs.
- Loading runs only when a group opens: reopens X50 and hides rows from reading across topics.
- A different start view per role: two people would see different lists under one address.
- Ticking several runs and the "แจกให้" bar here: handing out has its home on the approved Team page. Here one "มอบหมาย" button per run without a tester opens the same dialog.

### E2. Run page (M1, M3, with A27, v5 steps and v7)

The parts are the same in all three: the approved stacked steps (C uses the table, because it has the width), the bar of the approved v7 with results and saving, position with "ยังไม่ทดสอบถัดไป", environment values as in A27. Only the arrangement differs.

|                                          | A. Run information in one strip                                 | B. Run information as tabs                                                        | C. One case at a time with a map                                                                                                      |
| ---------------------------------------- | --------------------------------------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Pictures                                 | `run-A.png`, 1280 `run-A-1280.png`                              | `run-B.png`                                                                       | `run-C.png`                                                                                                                           |
| Idea                                     | Three cards become two lines above the work                     | Results, environment, time and defects are pages of their own                     | The list becomes a map of all 400 cases; the case gets the full width, notes stand beside the steps                                   |
| Work area starts at y [M]                | **255** (today 553)                                             | **220**                                                                           | 305                                                                                                                                   |
| Its height, all visible, 1440 / 1280 [M] | **631 / 451** (today 347 / 164 of 520 visible)                  | 666 / about 486 [Est]                                                             | 581 / not drawn                                                                                                                       |
| Case rows on opening, 1440 / 1280 [M]    | **9 / 5** (today 2 / 0), titles on two lines as today           | 9 / not drawn                                                                     | None, list opens with a button                                                                                                        |
| Result buttons and saving                | Always visible                                                  | Always visible                                                                    | Always visible                                                                                                                        |
| Kept in view while testing               | All numbers, judgement, pinned environment                      | Only progress; environment needs a click                                          | Progress and all results; environment needs a click                                                                                   |
| Best for                                 | All roles, short and long visits                                | Runs with 12 to 23 environment values; readers                                    | Long, uninterrupted testing                                                                                                           |
| Costs                                    | Cards need a compact form; differs from the approved v5 picture | A tester who checks the phone or OS leaves the case; one more level of navigation | Tiny coloured cells are hard for colour-blind and keyboard users; overlaps with the approved v7; ticking several cases needs the list |
| Work [Est]                               | Medium, web only                                                | Medium, web only                                                                  | Large, web only                                                                                                                       |

**Doing only the approved v7** was also considered. It solves M1 and M3 for people who press F, needs no new decision, and leaves everybody else (managers, viewers, short visits) with a work area that starts at 553. It is a good second step, not a replacement.

Other ideas rejected: a third column with run information (at 1440 the case would keep about 560 px); letting the cards scroll away (that is today's state after scrolling, still 520 px high); opening every run in v7 (hides the way out and the run information from readers).

### E3. Messages that need a yes to the wording

`run-messages.png` shows the four texts for C3, C4, M13 and M4. They fit every layout, so the safety repairs do not have to wait for the choice between A, B and C.

## F. Recommendation

**List: A. Run page: A, and after it the approved v7 with the same bar. Safe saving before both.**

**Why list A**

1. It answers all three problems at once: what needs action (quick views), overview (folded topics), density (9 rows instead of 4).
2. It keeps the topic order, the columns and the page rule people know, and uses the words and parts of the Team page approved on 2026-12-27.
3. The best of B stays possible inside it: "ความเร่งด่วน" can become a third choice of "จัดกลุ่มตาม". The best of C belongs in Reports, if managers ask for it.

**Why run page A**

1. It is the only one that keeps every number and the environment in view while the case is judged.
2. It gives the planned A27 its place without adding height, and the bar and position are the same component as in v7.

### Effect on UX

- Tester: result, saving and position always in view; no scrolling below the steps; a failed save or a colleague's result is always announced.
- Lead, Manager: late and ownerless runs with one click, both active releases together, a manager can assign where he sees the problem.
- Viewer, Executive: the overview and late work without the Team page.
- To relearn: "Status" is called "Plan status", new quick views, the three cards are now one strip. Nothing is removed. At 1280 the CSV button moves into "มุมมอง" and the "ถูกบล็อก" button of the case list into "+ ตัวกรอง".

### Effect on development

| Step (each stands alone)              | What                                                                                                                                                                                                                                                                                      | Web                                                     | API                                                                                                                                                                                                                                                         | Database    | Size [Est]                  | Needs a yes?                   |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | --------------------------- | ------------------------------ |
| **1. Safe saving**                    | C1 with m1, C2 with M5, C3 (in the save bar of today), M2, M13                                                                                                                                                                                                                            | Yes                                                     | No                                                                                                                                                                                                                                                          | No          | Small to medium             | Wording of C3 and M13          |
| **2. Nobody's result is overwritten** | C4: load the case again on opening; send the last seen result, refuse and ask when it changed. Compare the last recorded result, not the case's change time, because assigning also changes that                                                                                          | Yes                                                     | Yes, one optional field and one error                                                                                                                                                                                                                       | No          | Medium                      | Wording                        |
| **3. Rules and forms**                | M4, M9, M10, M11, M12, scroll to top after Next (M7), minor m2, m3                                                                                                                                                                                                                        | Yes                                                     | Search words, tester rule, message                                                                                                                                                                                                                          | No          | Small each, medium together | M4, M10, m3                    |
| **4. List A**                         | Filters for release, run state, overdue, no tester; counts; sort by due date and by last result; two-line rows; compact rows keep a short due date with "overdue" and the tested count and must fit at 1280; folded overview; sticky titles; links from Dashboard, Team and Reports (m10) | Yes, reuses the quick views, filter bar and sticky head | Yes: extends the list query, `runs/facets` and `runs/groups`; group totals of overdue and no tester; date of the last result per run (not in the run data today, can be taken from the stored results). The state rule exists already (`topics.compute.ts`) | No          | Medium                      | Mockup, Thai and English       |
| **5. Run page A**                     | Strip with A27, stacked v5 steps, bar and position shared with v7, one-line filters                                                                                                                                                                                                       | Yes                                                     | No                                                                                                                                                                                                                                                          | No          | Medium                      | Mockup; changes the v5 picture |
| **6. v7, then F2**                    | As approved, with the bar from step 5                                                                                                                                                                                                                                                     | Yes                                                     | As planned                                                                                                                                                                                                                                                  | As planned  | As planned                  | Already approved               |
| 7. Only if wanted                     | "Has NG" filter, grouping by urgency                                                                                                                                                                                                                                                      | Yes                                                     | Yes                                                                                                                                                                                                                                                         | Probably no | Small each                  | Yes                            |

- Step 4 shares the release choice, state pills and assign dialog with the Team page. Build them once, whichever comes first.
- Runs whose plan has no release must stay reachable: "ไม่มีรุ่น" is one of the choices, and it is on when the list opens.
- Minor findings go along with the step that touches the same screen: list and filters (m4, m11 to m19, m23, m24) with step 4, run page (m5 to m7, m21, m22) with step 5. The report order (m8) and My work (m9, m20) are separate questions for later.
- Tests: every step brings its own; step 1 needs tests for a failed save, an expired session and a Thai key layout.

### Open questions for the owner, with my suggested answer

1. **May steps 1 and 2 start at once, with the texts in `run-messages.png`?** Suggested: yes. Together they repair C1 to C4 and change no layout. The verdict changes only when all four are repaired.
2. **Layouts:** list A and run page A? Suggested: yes to both; then full mockups in Thai and English before any code.
3. **May the approved v5 picture change,** so that the three cards become a strip? Suggested: yes, otherwise the work area stays below the fold.
4. **Which releases are selected when the list opens?** Suggested: all being tested, as on the Team page, with "อีก 70 รอบอยู่ในรุ่น 1.1.6 · ดูทุกรุ่น" always visible. The alternative is all releases, as today.
5. **Bulk result:** only the untested cases as default? Suggested: yes, "replace all" stays one click away.
6. **May a tester give a run to someone else?** Suggested: no, only lead and manager; a tester may hand his own run back.
7. **Must an NG case have a text?** Suggested: yes, one line in "Actual result" or in the NG step.
8. **A "Has NG" filter in Test runs** (board 2A left it out)? Suggested: yes, behind "+ ตัวกรอง", not as a button.

### Limits

- The sketches do not work; clicks were counted from the drawn steps. English text widths, a two-line run title (about 30 px more), many environment values and sign-off were not drawn.
- The run page sketches have 5 short steps; the reviewed run has 6 to 14 long ones, which still scroll inside the panel (results and saving stay in view).
- The sketch rows are ordinary runs; "today" for the list was measured in the review copy with 300 runs.
- Not tried by anyone: a real lab PC, a real Thai keyboard, a screen reader, zoom, phones, the GUI-test panel.
- Sizes are estimates, not a schedule.
