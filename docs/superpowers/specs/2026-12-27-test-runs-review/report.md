> Review only, waiting for the owner. Nothing here is approved and no application code was changed.
> Evidence, file references and measurements: `findings.md`. Sketches: `options/` (throwaway, tag "ร่าง ยังไม่อนุมัติ").

# Test runs: UX/UI review (list of all runs and the run page)

Reviewed: the running app (commit ebcbe6f) and its source, with 8, 300 and 2,999 runs and one run of 400 cases, as lead, manager, tester, developer, viewer and administrator, at 1440x900 and 1280x720. Whether a real project reaches 3,000 runs is not known; 300 is the likelier size.

## A. Overall verdict

**Does not pass yet (ไม่ผ่าน), only because of 4 Critical findings about saving results. Once they are repaired: pass, but should be improved (ผ่านแต่ควรปรับปรุง).** Critical 4, Major 13, Minor 24.

| Part | Verdict | In one sentence |
| --- | --- | --- |
| List of all runs | Pass, but should be improved | Good at tens of runs, usable at hundreds, an archive rather than a work tool at thousands |
| Run page | Does not pass yet | The working model is right, but a result can be lost, left out or overwritten without a word |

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

| # | What happens | Who is hurt |
| --- | --- | --- |
| **C1** | **A typed note is lost when saving fails.** "Save & next" with a server error lost the text 6 of 6 times; also with an expired session or a closed tab while offline. The draft is deleted before the server has answered | Tester |
| **C2** | **With the Thai keyboard layout the result keys do nothing, and Enter then passes the case.** 5 cases: 0 results saved, no message | Tester who has just typed a Thai note |
| **C3** | **"Mark all OK", then "Save & next", leaves the case Untested.** The suggested result is out of view below the steps | Tester; Lead and Manager read too low a progress |
| **C4** | **A page that was open for a while overwrites a colleague's result.** B still sees "Untested", presses OK, and A's NG or Blocked with its note is replaced. B gets no message | Testers who share a run; Lead and Executive, because an NG can turn into OK |

### Major (13): a main task is slow, misleading or risky

| # | Where | What happens | Who is hurt |
| --- | --- | --- | --- |
| **M1** | Run | The work area starts at y = 553 (1440) and 556 (1280) and is 520 px high. On opening, 2 and 0 case rows are visible, no step and no save bar | Everybody |
| **M2** | Run | The mouse wheel carries the page 3,300 px or more into empty space; the panel leaves the screen | Everybody with long cases |
| **M3** | Run | The six result buttons are below all steps (3,563 px down at 1440). No "71 of 400", no "next untested" | Testers with a mouse; long runs |
| **M4** | Run | Bulk "Set result" replaces existing results in 3 clicks, without a question or Undo | Tester, Lead |
| **M5** | Run | Very fast result keys are lost on a slow computer, rarely stored on the wrong case | Fast testers on old PCs |
| **M6** | List | "What needs action?" cannot be asked: no run state, Overdue, No tester, Release or sort. "Status" is the plan's: 44% of the "In progress" runs are fully tested. "This release (1.1.8)" shows 469 runs of 1.1.7 | Lead, Manager, Viewer, Executive |
| **M7** | List | "Collapse all" leaves one line of 26 topics and still says page 1 of 120. Next leaves you at the bottom | Lead, Manager, Viewer from about 100 runs |
| **M8** | List | Only 2 to 4 full rows fit in the first screen; compact rows drop due date, "overdue", scenario and tested count, and at 1280 push Judgement off the screen | Lead, Manager |
| **M9** | List | Search needs one exact phrase: "RUN-34 08-056" finds 0. Topic, build and tester are not searched | Everyone from about 50 runs |
| **M10** | Both | Handing out follows different rules: a viewer can be made tester, a manager can assign on Team but not on the run page | Lead, Manager, and who gets work he cannot do |
| **M11** | Run | Re-run keeps the old build and does not say so, so a re-test is counted for the old build | Tester; everyone who reads numbers per build |
| **M12** | Both | Esc closes New test run and Edit with everything typed, no question; the Create button is out of view | Lead, Tester |
| **M13** | Run | Offline results look saved; one failed refresh replaces the whole page with an error | Testers on weak Wi-Fi |

### Minor (24)

Listed with their evidence in `findings.md` section 6. The ones worth doing early: drafts are kept per browser instead of per person (m1, together with C1), a copied link leaves the list at the top (m5), messages cover the save buttons (m6), "Pass rate 100%" beside untested cases (m4), giving cases to someone sends no message (m2).

### Known and decided, not new

- **Approved but not built:** expanded view v7, picture compare F2, environment display A27, stacked step rows of run page v5. The built step table leaves 114 px for Action at 1280; the approved v5 rows already solve that.
- **Decisions that cost something at scale (said openly):** the v5 picture keeps the stack of cards above the work area (M1); "newest change first" (X49) does not count a recorded result as a change (M6); pages count runs (X50), so an open list never shows all topics (M7); board 2A has no result filter, so the 433 runs with NG cannot be listed.

## D. Suggestions with reasons

| Problem | Suggestion | Why this way |
| --- | --- | --- |
| C1, m1, M13 | Delete a draft only after the server's answer; keep drafts per person; a "Saving" mark and "3 results not saved yet · Show · Try again"; a full error page only when there is no data | Never lose input; show the true state |
| C2, M5 | Read the physical key for all shortcuts; hold keys until the new case is on the screen | The step keys 1 2 3 already work this way |
| C3 | In the always visible bar: "ผลที่แนะนำ: OK" with "บันทึกเป็น OK และถัดไป". Enter without a result says so and stays; J skips | The approved picture has the person confirm; now the confirmation is where the eye is |
| C4 | Load the case again when it is opened. The save says which result it saw; if it changed, ask "Keep it / Replace it" | An NG must never turn into OK unseen |
| M1, M3 | Work area right below the title, result buttons and position always visible (section E, run page) | The main task first; no information removed, only folded into one line |
| M2 | Anchor the hidden inputs to the panel; a test on the page height | One line of code, large relief |
| M4 | "10 of 17 already have a result": only the untested ones (default) / replace all / cancel; plus Undo | Slow repair, cheap question |
| M6 | Quick views with counts (all, mine, not finished, overdue, no tester), run state on each row, Release as "one or several", sort by due date and by last result, "Status" renamed "Plan status", remove the date preset | Same words and parts as the approved Team page and Defects |
| M7 | "Collapse all" shows every topic with totals; after Next go to the top; keep folds; column titles, topic and sub topic stay in view | The totals already arrive from the server |
| M8 | Two-line rows with a release chip; names cut with a tooltip; new columns start switched off | About twice as many runs per screen with the same facts (measured in E) |
| M9 | Every typed word must match somewhere; also topic, build and tester | Run codes repeat between plans, so people type code + plan |
| M10 | One server rule (active tester or lead of the project), one list of people, the Team page's assign dialog also here | Same action, same rule everywhere |
| M11, M12 | One shared Re-run form and one shared Edit form with Build; "Same build as before" when unchanged; the close question other forms have; buttons fixed at the bottom; plan filled in from the filter | Reuse of what exists |

### Your questions, one by one

**1. Overall**
- *Layout and hierarchy?* List: good. Run page: the information stack pushes the work out of view (M1).
- *Easy to understand and start?* Yes for a first run. The risk is silent: the page moves on although nothing was saved (C2, C3).
- *Too many elements?* On the run page six equal header buttons and three cards above the work. Fold them, do not remove them.

**2. Data table**
- *Readable with many columns?* Yes with today's six. The space is spent on height, not on columns.
- *Widths?* ID is too narrow (long scenarios wrap to 8 lines), Tester too wide.
- *Long text?* Always in full: run code, plan number, due date and "overdue", tested count, state. Cut with a tooltip: scenario (one line), plan title, tester name. In full on the run page.
- *Sticky header or columns?* Sticky filter bar, column titles and current topic: yes. Sticky first column: only when someone switches on more columns than fit; the pins exist already.
- *Horizontal scroll?* Avoid it. Compact at 1280 has it today and should lose it.
- *Column visibility and customising?* Show/hide and pins exist and are enough. New columns (release, last result, remaining time) start switched off. Free widths are not needed now.

**3. Functions**
- *All buttons or grouped?* List: right as it is. Run page: Edit and Report visible, the rest behind "เพิ่มเติม"; the pause and log-time actions belong to the timer.
- *Primary and secondary clear?* List yes. Run page no: six equal buttons, and the real primary action, saving, is out of view.
- *Row actions?* Keep "⋯" and add Report and Re-run. One visible "มอบหมาย" only where a tester is missing.
- *Duplicates?* Two Edit and two Re-run forms (M11), and row menu entries that repeat links of the row (m18).

**4. Search and filter**
- *Convenient?* The bar is. The search is too strict (M9) and the most needed filters are missing (M6).
- *Many filters?* Quick views visible, everything else behind "+ ตัวกรอง". No separate advanced form.
- *Saved filters?* Not now. The address already holds a view. Saved views later, as decided in X50.

**5. Navigation and workflow**
- *Access and page changes?* Back works. Next should go to the top (M7).
- *Too many clicks?* Recording by keyboard: no (2 keys). By mouse: 95 wheel turns for 10 cases (M3).

| Role | Supported today? |
| --- | --- |
| Tester | Fast, but not safe (C1 to C4). My work leads to the right run |
| Lead | Can do everything; cannot list late or ownerless work here (M6) |
| Manager / Project Manager (one role in TMT) | Same gap; sees a late run but cannot assign from the run page (M10) |
| Executive, Authorized Viewer (the viewer role) | Can read everything and change nothing. Has no Team page, so the list is the only place to see late work, and it cannot show it (M6) |
| Developer | Gets from a defect to the run and back in one click |

**6. Scalability**
- *Tens to thousands?* Tens good. Hundreds: search, filters and tall rows slow people down. Thousands: works technically, but only with filters; no overview.
- *More columns and functions later?* At 1280 only about 100 px are free, so every new column squeezes the names. On the run page every new card pushes the work further down.
- *A way without complexity?* Yes: a folded overview with totals, filters with counts, two-line rows, one strip for run information. All of these patterns already exist in TMT.
