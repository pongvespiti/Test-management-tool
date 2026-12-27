> Review only, waiting for the owner. Nothing here is approved and no application code was changed.
> Merges `list.md`, `run-page.md` and `roles-scale.md` after a second check. Pictures: `img/`.

# Test runs: verified and merged review (application code of commit ebcbe6f)

[V] = I repeated it in the running review copy or read the code again. [R] = measured by one of the first three reviewers only; I did not repeat it.
Runs in the test projects: small 8, middle 300, large 2,999 (a stress case; whether a real project gets that big was not checked). The big run has 400 cases.
Files: runs = `apps/web/src/features/runs/`, api = `apps/api/src/modules/`.

**Severity.** Critical = in normal use, test work is lost, not counted or overwritten, and the user is not told or cannot get it back. Major = a main task is slow, misleading or risky. Minor = the rest.

## 1. Verdict suggestion

**Overall: does not pass yet (ไม่ผ่าน), only because of the 4 Critical findings about saving results. When they are repaired: pass, but should be improved (ผ่านแต่ควรปรับปรุง). Critical 4, Major 13, Minor 24.**

The layout and the working model are sound; no redesign of the menu is needed.

| Part             | Verdict                                                                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| List of all runs | Pass, but should be improved (ผ่านแต่ควรปรับปรุง). No Critical. Good at tens of runs, usable at hundreds, an archive rather than a work tool at thousands |
| Run page         | Does not pass yet (ไม่ผ่าน): the idea is right, but saving is not safe. C1 to C4 look like small or medium repairs without a new layout                   |

- Speed is **not** the problem: 3,000 runs and 400 cases both work.
- PENDING A32 says the pilot was cancelled, so this report does not use a pilot date. (`run-page.md` still says "not ready for the pilot"; read it as "not ready for real records".)

## 2. Keep

- **List:** one-line filter bar with counts and removable chips; search, filters and page in the address; Back returns to the same place [R]. Column show/hide, pins, row height. Group headers show totals of the whole group and "(cont.)". No sideways scroll in normal rows at 1280 and 1440 [V]. Result bar has text, so it does not depend on colour. One clear primary button; viewers do not see it [R].
- **Run page:** list beside case with a width remembered per person; 2 keys per OK case and an instant next case; only visible rows are drawn; steps table with keys 1 / 2 / 3 from the physical key, Mark all OK with Undo; a defect made from an NG step is filled in; the summary legend is also a filter; timers start and pause by themselves; a completed plan is clearly locked.
- **Unsaved typing survives** a reload, another case, and an expired session that is found before Save: the bell asks the server every 60 s, went to login after 58 s, and the text was back after signing in [V]. (The loss in C1 starts when Save is pressed.)
- **Roles and numbers:** the server enforces rights; list, Team, Schedule and SQL counts agree [R]. Defect to run and back is one click and lands on the right case [R].
- Each result keeps its history, so C4 and M4 below can be repaired by hand, case by case [V].

## 3. Owner decisions and planned work (not new findings)

| Decision or plan                                                                                                                                                                              | What it means here                                                                                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Expanded view v7, picture compare F2, environment display A27 (approved, not built)                                                                                                           | v7 solves M1 and M3 only for people who switch to it. A27 adds height to the normal view if it is put on top of today's stack                                                                                                        |
| Run page v5: stacked step rows (approved picture; the built table A3a has columns instead)                                                                                                    | Today Action has 180 px at 1440 and **114 px at 1280**, and one long step is 393 / 633 px high in a 520 px panel [V] (`run-04-steps-1280.png`). Effect: Major. Build the approved v5 rows for narrow panels; no new design is needed |
| v5 keeps the stack of cards above the work area                                                                                                                                               | The picture was a full-page one and did not show the fold. **The owner should decide again**, see M1                                                                                                                                 |
| X49: newest change first; breadcrumb Test plans > plan > run                                                                                                                                  | Built as decided. But recording a result does not count as a change, so the order does not show recent testing (M6). The breadcrumb never leads back to the list; Back does                                                          |
| X50: pages count runs, group headers repeat                                                                                                                                                   | Good for reading. Its cost is M7                                                                                                                                                                                                     |
| Board 2A: no result filter on Test runs                                                                                                                                                       | 433 runs with NG cannot be opened as a list. **ASK again**                                                                                                                                                                           |
| Team page variant A approved 2026-12-27 (A37): run state, Overdue and Unassigned pills, Release "is any of", all releases being tested selected on opening, two-line rows with a release chip | **Use the same words and parts in Test runs** (M6, M8). Finding and handing out late or ownerless work gets its home there, so ticking several runs in this list is not needed now                                                   |
| X50: saved views later                                                                                                                                                                        | Keep that order                                                                                                                                                                                                                      |
| Case info box stays two lines at 1280 (A31); Thai word list and pass rate wording (A29 / A31)                                                                                                 | Not reported as defects                                                                                                                                                                                                              |

## 4. Critical

**C1. A typed note is lost when saving fails.** (run page C1; wider than first reported)

- What [V], tester types an Actual result and presses:
  - **Save & next, and the server answers with an error:** the message "Could not save EC56-021" appears, but the text is already gone from the page and from the browser. 6 of 6 tries, page still open. With a lost connection: gone in 1 of 3 tries.
  - Save or Save & next with an expired session: login page, text gone after signing in.
  - Save while offline, then the tab is closed: gone.
  - Kept: "Save" (without next) with an error and the page open, and Save & next with a lost connection in the other 2 tries.
- Corrected: "typed in the evening, saved next morning" happens only when Save is pressed before the next bell check finds the expired session (up to 60 s). A computer waking from sleep was not tried. A server restart or bad Wi-Fi is the likelier way.
- Cause: the screen shows the new result before the server has answered; draft and "saved" then look equal and the draft is deleted. `runs/use-result-form.ts:176`, `apps/web/src/services/runs.ts:233`.
- Hurts: Tester. Principle: never lose user input.
- Do: delete the draft only after the server's answer. In the same step keep drafts per person (m1), or the next person on a shared PC gets the kept text.
- Size: small, web only.

**C2. With the Thai keyboard layout the result keys do nothing, and Enter then passes the case.** (run page C2)

- What [V]: key O with the Thai layout, then Enter, 5 times: 0 results saved, 5 cases passed, no message. O C N B T A and J K read the character; the step keys 1 2 3 read the physical key and work.
- Hurts: every Tester who has just typed a Thai note and works by keyboard. Principle: consistency, visible status.
- Evidence: `runs/run-page.tsx:384-411`, `components/common/result-buttons.tsx:97`; the right way is in `runs/step-flow.ts:7`.
- Do: use the physical key for all shortcuts. Size: very small, web only.

**C3. "Mark all OK", then "Save & next", leaves the case Untested.** (run page C3)

- What [V]: all steps OK, Save & next. The request says `status: untested`, the page moves on, no message. The steps are saved, but the case counts as not executed. The line that suggests "OK" is below all steps, out of view (`run-05-mark-all-ok.png`).
- Not a wrong decision: the approved picture has the person confirm the suggested result ("Apply"). The confirmation is just not visible when it is needed.
- Hurts: Tester; Lead and Manager, who read too low a progress. Principle: error prevention.
- Do: in the bar that is always visible: "Suggested: OK. Save as OK & next". Enter on a case without a result gives a short message and stays; J is the key to skip.
- Size: small, web only. The wording needs the owner's yes.

**C4. A page that was open for a while overwrites a colleague's result without a word.** (new, found in this check)

- What [V], run page open for tester B. Tester A then records a case as NG (first test) or Blocked (second test) with a note:
  - 16 to 20 s later B still sees the case as **Untested**. In the second test the same panel said "Untested" and "History (1)" (`verify-stale-case.png`).
  - B presses OK, Enter. The server stores OK and **clears A's note**. B gets no message; for A, the code sends none either.
- Cause: the case list is loaded when the page opens and is not refreshed by saving, by moving between cases or by coming back to the window (`services/runs.ts:221`, `query-provider.tsx:20`). The save does not say which version it is based on, and always sends the text fields (`runs/result-body.ts`).
- Softened: B must reach that case. "Save & next" walks through the whole run, and Assign for part of a run invites two people into it. With the filter "Assigned to me" it does not happen. A's result stays in the history.
- Hurts: Testers who share a run; Lead and Executive, because an NG can turn into OK. Principle: visibility of status, error prevention.
- Do: (1) refresh the case when it is opened, and the list from time to time; (2) the save tells the server which result it saw; if it has changed: "Tester A recorded NG at 14:02. Keep it / Replace it".
- Size: medium, web + API. A database column is probably not needed, because each result already has a time.

## 5. Major

### Run page

**M1. The work area starts below the fold and is only 520 px high.** (run page M1) **Owner decision needed.**

- Measured [V]: it starts at y = 553 (1440x900) and 556 (1280x720). On opening 347 and 164 px of it show: **2 and 0 case rows**, no step, no save bar. After scrolling it stays 520 px although 900 px are there. [R]: 640 on a completed plan, 745 with 23 environment values, 955 with the Defects card open, which stays open for every run.
- Hurts: everybody, most at 1280x720. Principle: main task first.
- Evidence: `runs/run-page.tsx:76, 352`; `run-01-open-1280.png`; `runs/run-defects-card.tsx:15`.
- Do: one-line strip instead of three cards. Options in `run-page.md` section 5; I agree with A (strip) for the normal view plus v7. The heights there are calculated, so draw it first.
- Size: medium, web only, needs a mockup.

**M2. The mouse wheel carries the user into an empty page.** (run page M2 and roles M8, the same bug)

- Measured [V]: the page is 4,456 px high at 1440 and about 6,420 at 1280, while the content ends near 1,121. Turning the wheel **inside** the case panel is enough: at its end the page itself goes on, until the panel is 2,878 px above the screen (`verify-wheel-to-blank.png`).
- Cause: hidden inputs and labels are placed relative to the page. Setting the panel to `relative` in the browser gave 1,121 px [V]. `runs/run-page.tsx:621`.
- Hurts: everybody with long cases. Do: `relative` on the panel (and check the drawer), plus a test on the page height. Size: very small, web only.

**M3. The six result buttons are under all the steps, and nothing says where you are.** (run page M3 and M6; partly planned in v7)

- Measured: buttons 3,563 px (1440) and 5,527 px (1280) down in a panel of 520 px for the case I opened [V]. 95 wheel turns for 10 OK cases by mouse; 0 by keyboard [R]. Save & next goes to the next row, tested or not; no "71 of 400", no "next untested" (`run-page.tsx:260-290`).
- Softened: a click on "Untested" in the summary filters the list, and Save & next then stays inside it [R].
- Hurts: Testers with a mouse; long or shared runs. Principle: Fitts, recognition.
- Do: use the planned v7 bar (results, Previous / position / Next) in the normal view too, and add "Next untested". It is also the place for C3. Size: medium, web only.

**M4. Bulk "Set result" replaces existing results without a question.** (was Critical, now Major)

- What: 17 ticked cases became NG in 3 clicks, no question, no Undo [V]. In the first review 10 of 17 had a result and were replaced too [R]. The head box takes all shown cases. "Remove" beside it does ask, and "Reset" too. `runs/run-bulk-bar.tsx:71`.
- Why lower: the person chooses this action, the number is shown ("17 cases selected"), and history keeps the old results. Still, repair is case by case.
- Do: "10 of 17 already have a result": Only the 7 untested (default) / Replace all / Cancel; plus Undo. Size: small, web only.

**M5. Very fast result keys are lost on a slow computer, rarely stored on the wrong case.** (was Critical, now Major)

- Measured [V], 10 cases by keyboard:

| Processor (simulated) | Pause before the next key | Lost      | Wrong  |
| --------------------- | ------------------------- | --------- | ------ |
| full speed            | 120 to 300 ms (4 series)  | 0         | 0      |
| 2x slower             | 250 ms / 300 / 500        | 3 / 0 / 0 | 0      |
| 4x slower             | 250 to 500 ms (5 series)  | 5 to 6    | 0 or 1 |
| 4x slower             | 800 and 1,200 ms          | 0         | 0      |

- Why lower: it needs a slow PC **and** a key within about half a second, before the next title can be read. The first review saw losses at full speed below 150 ms; I did not. Not tried on a real lab PC.
- Do: hold keys until the new case is on screen. Do it together with C2. Size: small, web only.

**M6. "What needs action?" cannot be asked in the list of all runs.** (list L1, L7; roles M1, M2)

- What [V]: filters are Plan, Topic, Sub topic, Status, Tester, Build, Date range. In the large project these sets exist but cannot be opened: **129 overdue** runs, **111 open runs without a tester** (134 in all), 433 with NG. There is no Release and no sort.
- **"Status" is the state of the plan.** Of 1,190 runs marked "In progress", **529 (44%) are fully tested and 353 (30%) have not started**. The same finished run says "In progress" here and "Done" in Team and My work.
- **"This release (1.1.8)" gives a wrong answer:** 994 runs, of which 469 belong to 1.1.7, because it filters by dates. 1.1.7 is active too and is not offered (`runs/release-preset.ts:11`).
- **Order:** "last edited" ignores results: of 374 runs with a result in the last 7 days, 24 are on the first page of the ungrouped list. The exact figure depends on the test data; the rule is in the code.
- Softened: late and ownerless runs can be found on Team (lead and manager only), one release at a time today.
- Hurts: Lead, Manager and Project Manager every day; Viewer and Executive, who cannot open Team. Principle: visibility of status, consistency.
- Do: run state and Release filters, "No tester", quick views with counts as on Defects (All, Mine, Not finished, Overdue, No tester); rename Status to "Plan status"; remove the preset or call it "Dates of 1.1.8"; sort by due date and last result. "Has NG" only if the owner agrees.
- Size: medium, web + API, probably no database change. Reuse what the approved Team page needs.

**M7. The grouped list gives no overview.** (list L3)

- Measured [V]: "Collapse all" on the large project leaves **one line, "Accessibility 38"**, while the footer says page 1 of 120. There are 26 topics. After Next you land at the bottom of the new page (scroll 2,264 of 3,164).
- [R]: seeing all topics takes 121 pages; no topic name is in view further down a page; folds are lost after opening a run.
- Softened: the Topic filter reaches one topic in 3 clicks and shows all topics with counts.
- Hurts: Lead, Manager, Viewer from about 100 runs. Principle: a control must do what it says.
- Do: "Collapse all" shows all topics with totals (the data already arrives with `runs/groups`); after Next go to the top of the table; keep folds; keep the topic name in view. This does not change X50 for the open list.
- Size: small (scroll, folds), medium (overview); web only.

**M8. Normal rows are too tall, and compact rows drop what matters.** (list L4 and L5)

- Measured in the large project [V]:

|                                                     | 1440x900               | 1280x720                |
| --------------------------------------------------- | ---------------------- | ----------------------- |
| Normal: full runs in view / middle height / highest | 4 / 87 px / 173 px     | 3 / 93 px / 205 px      |
| Compact: full runs in view / table in its box       | 11 / 1,161 in 1,142 px | 6 / **1,161 in 982 px** |

- Compact at 1280: Judgement is off the screen and one letter of Pass rate is left (`list-compact-1280.png`), because long tester names may not wrap (Tester column 419 px). It also hides due date, "overdue", scenario and tested count, without a tooltip (`runs/run-table-parts.tsx:109-172`).
- Normal: long scenarios are squeezed under the ID while the Tester column (273 px) has spare room.
- Hurts: Lead and Manager who compare runs. Principle: density without losing information.
- Do: two-line rows as on the approved Team page; compact keeps a short due date with "overdue" and the tested count; names cut with a tooltip. New columns start switched off. Size: small, web only, needs a mockup.

**M9. Search does not accept several words and misses what is on the screen.** (list L6)

- Measured [V]: "Smoke" 387, "smoke regression" **0**; "RUN-34" 48, "RUN-34 08-056" **0**; topic "Accessibility" 0, build "1.1.8.28" 0, "Tester Romeo" 0.
- Softened: topic, build and tester can be found through Filter. Combining run code and plan number is the real gap, because codes are only unique inside a plan.
- Hurts: everyone from about 50 runs. Evidence: `api/execution/run-list.ts:35-47`.
- Do: every word must match somewhere; add topic, build, tester. Size: small, API.

**M10. Handing out work follows different rules in each place.** (roles M4, run page M14 and m4, list m5)

- [V]:
  1. Edit test run accepted a **viewer** and a **developer** as tester, who then get "Run … was given to you". They cannot record results. For cases of a run the server refuses the same developer (422); the menu for cases still offers developers.
  2. The menus of Edit and Re-run list all members without search, viewers and developers included.
  3. A tester may give a run away through Edit.
  4. A manager may assign on Team, but the run page shows him only Report and Excel, even on a late run.
- [R]: a tester gets 403 on Team for the same action as in 3.
- Hurts: Lead, Manager, and the person who gets work he cannot do. Principle: consistency, error prevention.
- Evidence: `api/execution/runs.service.ts:269` against `run-changes.service.ts:69`; `runs/dialogs/edit-run-dialog.tsx:144`; `runs/run-cases.ts:173`.
- Do: one server rule (active tester or lead of the project), one list of people, and the Team page's assign dialog also on the run page. **ASK:** may a tester give a run to someone else?
- Size: small, web + API.

**M11. Re-run from the run page keeps the old build and does not say so.** (roles M5, run page m3)

- What: the Re-run form of the run page has no build field and no word about the build [V]; without one the server takes the source run's build (`packages/shared/src/schemas/execution.ts:179`). The plan page's form has "Build to re-test" (`plans/run-forms.tsx:424`). Edit test run is also there twice, and the run page's form has no Build [V].
- Effect: a re-test after a fix is counted for the old build in the reports per build. It can be corrected on the plan page.
- Hurts: Tester; Lead and Executive, who read numbers per build. Principle: consistency.
- Do: one shared Re-run form and one shared Edit form with the plan page's fields and a due date; say "Same build as before" when it is not changed. Size: small to medium, web only.

**M12. New test run and Edit test run throw typed work away.** (list L8, run page m3)

- What [V]: Esc closes both forms at once with everything typed, no question. "Create test run" is at y = 1,063 in a window of 900 or 720 px, so it is out of view at first.
- [R]: with one plan filtered, the form asks for the plan again; it does not say how many cases will be added.
- Hurts: Lead, Tester. Principle: error prevention.
- Do: the close question that other forms already have (`useCloseGuard`), buttons fixed at the bottom, plan prefilled. Size: small, web only.

**M13. The page hides save problems and overreacts to refresh problems.** (run page M7, M8)

- Offline: rows show the new result as if it were saved. [R]: OK with no mark for 12 s; sent by themselves when the network returned, if the tab was still open. [V]: the draft is already deleted in that moment (C1).
- The opposite [V]: one failed refresh after a good save (503) replaces the whole page with "Something went wrong", although all data is in memory (`run-page.tsx:111`, `run-12-page-replaced.png`).
- Hurts: Testers on weak Wi-Fi; everybody at a server restart. Principle: honest system status.
- Do: a "Saving…" mark and "3 results not saved yet · Show · Try again"; full error page only when there is no data. Size: small to medium, web only. Do it right after C1.

## 6. Minor

Web only and small, unless noted.

| #   | Finding                                                                                                                                                                                                                                                                                                                                                                                            | Checked                                 |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------- |
| m1  | Drafts are kept per browser, not per person; the next person on a shared PC gets them. Fix together with C1 (`runs/drafts.ts:100`)                                                                                                                                                                                                                                                                 | [V] code                                |
| m2  | Giving **cases** of a run to someone sends no message (18 cases: 0 messages); giving a run does. My work shows them. API + text                                                                                                                                                                                                                                                                    | [V]                                     |
| m3  | A case can be saved as NG with no text although the field says "required for NG". **ASK:** require it, or change the hint                                                                                                                                                                                                                                                                          | [V]                                     |
| m4  | "Pass rate 100%" stands beside runs with cases still untested (179 runs of 2,999). The formula is the agreed one and the row says "6 OK · 8 untested"; add "7 / 400 tested". Compact rows hide that text                                                                                                                                                                                           | [V] count                               |
| m5  | A copied link to a case, or a reload, opens the right case but leaves the list at the top; the row is out of view (case 251 of 400). Was Major; J or K brings it back                                                                                                                                                                                                                              | [V]                                     |
| m6  | Messages cover Save and Save & next for 3.5 s after a defect is logged. Was Major                                                                                                                                                                                                                                                                                                                  | [V] picture, [R] time                   |
| m7  | At the allowed minimum width the list has almost no Title column (56 px for a viewer; none [R] for a tester, who also has tick boxes), and the filters stack into 6 rows. Default: 3 filter rows. Was Major                                                                                                                                                                                        | [V]                                     |
| m8  | Run report of 400 cases: about 95,900 px long, the NG details start at 31,900 px after the full case list, no jump links. Correct as a document; its order may follow the controlled form, so **ASK** before changing it. Links and "problems only" can be added on screen. Was Major                                                                                                              | [V]                                     |
| m9  | My work lists at most 100 waiting cases, NG first ("Showing the first 100 of 2333"); its search looks only in these. Untested cases disappear once one person has 100 open NG and blocked cases. Counted in the test data: only 1 person reaches that (307, all 100 rows were NG); the next has 81, and the busiest of the middle project 62. My topics still shows the runs. Was Major. Web + API | [V]                                     |
| m10 | Dashboard, Team, Reports and Releases have no link to a filtered Test runs list; Dashboard stops at "10 of 77 runs". Do it after M6. Was Major                                                                                                                                                                                                                                                     | [V] code                                |
| m11 | `?page=999`: empty table, footer says 2976–3000 of 3,000                                                                                                                                                                                                                                                                                                                                           | [V]                                     |
| m12 | English in the Thai page: "Suggested: NOT PASS"; also "(No section)" and "Choose a suite to filter its cases." "Test ID" and "Tester" belong to the open word list                                                                                                                                                                                                                                 | [V] first two in code or app, [R] third |
| m13 | Topic takes one value, other filters several, with the same look (`project-runs-page.tsx:213`)                                                                                                                                                                                                                                                                                                     | [V] code                                |
| m14 | Tester filter: 11 of 31 lines can never have a run; put people with runs first                                                                                                                                                                                                                                                                                                                     | [R]                                     |
| m15 | Plan names in the Plan menu are cut without a tooltip                                                                                                                                                                                                                                                                                                                                              | [R], picture                            |
| m16 | "+N more" chips can be removed but not changed                                                                                                                                                                                                                                                                                                                                                     | [R], picture                            |
| m17 | If group totals fail to load, a header shows the page count as the total (`runs/run-group-layout.ts:71`)                                                                                                                                                                                                                                                                                           | [V] code                                |
| m18 | Row menu repeats two links of the row; Report and Re-run are missing there                                                                                                                                                                                                                                                                                                                         | [V] code                                |
| m19 | CSV has no scenario, release or link, although the scenario tells runs apart                                                                                                                                                                                                                                                                                                                       | [V] code                                |
| m20 | My work is always empty for a Manager (also Viewer and Developer [R]) and says "Nothing is waiting for you". **ASK**                                                                                                                                                                                                                                                                               | [V] manager                             |
| m21 | "(overdue)" is plain grey text on the run page; six header buttons of equal weight; the suite name is repeated in the case path                                                                                                                                                                                                                                                                    | [R], pictures                           |
| m22 | Only looking at an untested case leaves the "unsaved" dot; with rows ticked, a letter key still changes the open case                                                                                                                                                                                                                                                                              | [R]                                     |
| m23 | Keyboard in "+ Filter": focus is lost after picking a field, arrow keys do nothing. The bar is shared, so one fix helps every list                                                                                                                                                                                                                                                                 | [R]                                     |
| m24 | Server: the grouped list takes 197 ms against 26 ms ungrouped, mostly for sorting names (`run-groups.ts:22`); one shared collator is far faster in a small test. The list also loads all plans with their runs (2 MB before compression) for one menu. Waste today, a delay later                                                                                                                  | [V]                                     |

Smaller remarks stay in the three part reports.

## 7. Refuted, corrected or lowered

| Claim                                                             | Result                                                                                                                                                    |
| ----------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run C1: "A 500 with the page open keeps the text"                 | **Wrong for Save & next**: lost 6 of 6 times. True for Save only. C1 is wider                                                                             |
| Run C1: "typed in the evening, saved next morning is a real case" | **Narrowed, not refuted**: when the 60 s check finds the expired session first, the draft survives; the text is lost if Save is pressed before that check |
| Run C4 (bulk) as Critical                                         | Lowered to M4: chosen on purpose, number shown, history kept                                                                                              |
| Run C5 (fast keys) as Critical                                    | Lowered to M5: none lost at full speed in 4 series; needs a slowed processor and under about 0.8 s                                                        |
| List L7: the order "is not what was agreed"                       | **Refuted as worded**: X49 says "last edited first" and that is built. The missing sort stays in M6                                                       |
| List L2 (pass rate misleads) as Major                             | Split: the plan state is in M6; the percentage is m4, because formula and text are right                                                                  |
| List L4 "all sizes"                                               | Only where a tester name is long. The hidden due date applies always                                                                                      |
| Run M11: "Title column has no width"                              | 56 px as a viewer in my check; with the tick boxes of a tester there is less. Nearly the same effect                                                      |
| Run M4 (narrow step text) as a new Major                          | Measured correctly, but the approved v5 rows already answer it: section 3                                                                                 |
| Run M7 and M8                                                     | Merged into M13                                                                                                                                           |
| Roles M3, M6, M7; run M5, M10, M11, M12, M13 as Major             | Lowered to Minor with the reason in the table                                                                                                             |
| Roles M8                                                          | Same bug as run M2, counted once                                                                                                                          |
| "ASK about 6C, handing out several runs"                          | Not needed for this menu: the Team page variant A was approved on 2026-12-27                                                                              |
| "Before the pilot"                                                | Outdated, see PENDING A32                                                                                                                                 |

## 8. Suggested order (nothing starts before the owner agrees)

1. **Safe saving:** C1 with m1, C2 with M5, M2, C4, M13. No new look, except the short messages of C4 and M13.
2. **Small repairs that need a yes to wording or rule:** C3, M4, M10 (points 1 and 2), M11, M12, M9.
3. **Mockup first (Thai and English):** run page M1 + M3 + stacked v5 steps with A27 and v7 in one design; list M6 + M7 + M8 with the parts of the approved Team page.
4. Minor findings along the way.

**Questions for the owner**

1. May the approved v5 picture change so that the work area starts higher (M1)?
2. Bulk result: is "only the untested ones" the right default (M4)?
3. Must an NG case have text (m3)?
4. May a tester give a run to someone else (M10)?
5. Is a "Has NG" filter wanted in Test runs after all (M6)?

## 9. Limits

- Not tried by anyone: a real lab PC, a real Thai keyboard (key events were sent as a Thai layout sends them), a screen reader, zoom, phones, sign-off data, the GUI-test panel.
- C4 was tested with two users on one run, one case each time; a run that is refreshed by hand shows the right result.
- My own run, its results and its 3 messages were removed; the large project is back to 2,999 runs and 318 defects. Its activity log lines stay. The review app was left running.
