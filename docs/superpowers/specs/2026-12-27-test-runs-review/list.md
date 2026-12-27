# Test runs review: THE LIST PAGE

> Review only. Nothing was changed; every suggestion waits for the owner. Pictures: `img/list-*.png`.

Measured on the review copy (commit ebcbe6f) on 2026-12-27/28 as lead, with checks as viewer. S = DEMO 8 runs, M = MID 300, L = LARGE 2,999 (3,001 while I measured: parallel agents had added two runs named RUNPAGE-*). [V] = measured in the running app or the database, [C] = read in the source only.
Files are under `apps/web/src/features/runs/` unless a path is given. page = project-runs-page.tsx, parts = run-table-parts.tsx, groups = run-groups-table.tsx, bar = `apps/web/src/components/common/filter-bar.tsx`.

## 1. Verdict for this part

**Pass, but should be improved (ผ่านแต่ควรปรับปรุง). Critical 0, Major 8, Minor 16.**

- **Tens of runs:** good. Everything fits on one page and is easy to understand.
- **Hundreds:** usable if you know the plan or the build. Questions such as "what is late" or "what has no tester" cannot be asked here.
- **Thousands:** fast, but it is a long archive (121 pages) and not a tool for finding work. The grouped view does not give the overview it promises.

No Critical: every run can be reached, data is right, and "late" and "no tester" can be answered on the Team page, one release at a time.

## 2. Measurements

**Rows visible on opening, with no filter (full run rows above the fold, EN; TH is the same, or differs by 1 to 2 rows)** [V]

|     | 1440x900 grouped | 1440 flat | 1440 compact grouped | 1280x720 grouped | 1280 flat | 1280 compact grouped |
| --- | ---------------- | --------- | -------------------- | ---------------- | --------- | -------------------- |
| S   | 5                | 6         | 7                    | 3                | 3         | 5                    |
| M   | 4                | 4         | 8                    | 2                | 2         | 4                    |
| L   | 4                | 3         | 11                   | 3                | 2         | 6                    |

- First run row starts at y 411 grouped, 322 flat. That is 46% of 900 px and 57% of 720 px.
- L row height, comfortable: median 87 px grouped and 125 px flat at 1440, 93 and 141 px at 1280, highest 205 px. Compact: 37 px grouped, 81 px flat.
- L, 25 rows: page height 3,222 px at 1440. 100 rows: 11,006 px.
- Column widths, L 1440 grouped (px): Test ID 211, Plan 223, Tester 273, Results 186, Pass rate 89, Judgement 104, menu 56.

**Speed (median, lead, on a shared machine)** [V]

|                                              | S        | M          | L           |
| -------------------------------------------- | -------- | ---------- | ----------- |
| Open the page until the first run is visible | 0.52 s   | 0.56 s     | 1.07 s      |
| API list, grouped, 25 rows                   | 24 ms    | 29 ms      | 203 ms      |
| API list, flat, 25 rows                      | 20 ms    | 19 ms      | 24 ms       |
| API groups / filter counts                   | 9 / 9 ms | 15 / 23 ms | 63 / 104 ms |

L in the browser: next page 0.11 s, tick a tester 0.16 s, search 0.56 s (0.3 s of it is the typing delay) or 0.24 s with Enter, change grouping 0.28 s, CSV of all 3,001 runs 2.6 s. **Speed is not a problem at this size.**

**Clicks for common questions in L**

| Question                             | Clicks in this list                                                                           |
| ------------------------------------ | --------------------------------------------------------------------------------------------- |
| My runs                              | 3 (Filter, Tester, Me)                                                                        |
| My unfinished runs                   | Not possible (My work does it)                                                                |
| Overdue runs                         | Not possible                                                                                  |
| Runs without a tester                | Not possible (134 exist)                                                                      |
| Runs with NG                         | Not possible (434 exist)                                                                      |
| Release 1.1.8                        | 5 through Build (Filter, Build, 3 ticks), which misses runs without a build; or tick 10 plans |
| Jump to topic "ความปลอดภัยของข้อมูล" | 3 through the Topic filter; 114 with the Next button                                          |

## 3. Keep

- One-line filter bar with a number beside every value, removable chips, "Clear all"; the search box inside a menu appears once there are 7 values.
- The empty state names every filter in use and offers "Clear filters". Loading keeps the old rows. The error box has "Try again" and appears after 3.6 s of retries.
- Search, filters, page and page size are in the URL. After opening a run and going Back, URL and scroll return exactly (1,500 px before and after) [V].
- The column titles stay in view while scrolling. No sideways scroll in comfortable rows at 1280 or 1440, in either language [V]. When the table does scroll sideways, ID and row menu are pinned, and the user chooses the pins.
- Column on/off, row height, Reset, grouping switch, rows per page from the server.
- Group headers show totals of the **whole** group, not of the page, and "(cont.)" is honest.
- Result bar plus text ("7 OK · 1 NG · 5 untested"): it does not depend on colour only. "overdue" is written, not only red.
- One clear primary button. Viewers do not see it. Real links on run and plan, so middle click works.
- The CSV exports all runs that match, not only the page.

## 4. Owner decisions, not defects

| Decision                                                              | What it costs at scale                                                                                                       |
| --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| X50 item 1: pages count runs, and group headers repeat with "(cont.)" | Right for reading, but no page shows all topics (L3)                                                                         |
| X49: newest change first; date range = tested date or due date        | Order: the app does not do what the words say when results are recorded (L7)                                                 |
| Board 2A: no result filter on Test runs                               | Runs with NG cannot be found here (L1). I suggest asking him again                                                           |
| 6C on the Team page: hand out one run at a time                       | Ticking several runs here would reopen it. **ASK**; I do not propose it as a defect                                          |
| X50: saved views after the pilot                                      | Keep that order. Quick views (L1) cover most of the need                                                                     |
| Test ID, Tester and Build stay English in Thai                        | Deliberate in the translation files; I found no recorded decision. Belongs to the open Thai word list question (PENDING A29) |
| Browser Back does not undo a filter (known limit, whole app)          | Back leaves the page instead [V]                                                                                             |

Not looked at as defects because the data causes them: repeated scenario texts, no Test plan tables, "Tester Kilo" names.

## 5. Major

**L1. The list cannot answer "which runs need action?" (from about 50 runs).**

- What: filters are Plan, Topic, Sub topic, Status, Tester, Build and Date range. There is no Release, no overdue, no "no tester", no not started / in progress / done, no NG or blocked. "Status" is the status of the **plan**.
- Measured [V]: L has 129 overdue runs, 134 without a tester, 434 with NG and 309 partly tested. None of these sets can be opened. The list opens on all 3,001 runs; 1,770 of them (59%) belong to completed plans, and page 1 is simply the first topic of the alphabet.
- The date menu has Today, Last 7 days and only one release: "This release (1.1.8)", although 1.1.7 is active too. It filters by dates, not by release, so runs of 1.1.7 in the same days are in the result.
- The parts exist: Defects has quick views with counts and an "Unassigned" value.
- Hurts: Lead, Manager and Project Manager every day; Executive who wants one release; Tester a little (My work helps).
- Evidence: page:190-334; `release-preset.ts:11`; `apps/api/src/modules/execution/run-list.ts:15-49`; `list-collapse-all.png`.
- Principle: visibility of status, recognition rather than recall, efficiency of use.
- Do: Release filter; quick views with counts; "No tester" in the Tester menu; rename Status to "Plan status". See section 7.
- Size: medium, web + API. No database change.

**L2. "Pass rate" and the blue pill can be read as "this run is nearly done" when it is not (all sizes).**

- Measured [V]:
  - A run with **7 of 400 cases tested shows 100.0%** in bold (`list-flat-1280-passrate.png`; a temporary row of another agent). A run of the seed: RUN-18, "6 OK · 8 untested", 100.0% (`list-scrolled-1440.png`). In L, 179 runs show 100% with cases still untested, 57 of them less than half tested. In M it is 38 and 11.
  - The pill "In progress" is the plan's. Of 1,192 runs under in-progress plans, 529 are fully tested and 354 have not started, but all look the same.
  - Topic headers show 96.0% although about a quarter of the bar is grey.
- Softened: the text under the bar is right, and the formula is the one used everywhere in TMT (whether Reports should show pass rate or OK % is already an open question, PENDING A29).
- In compact rows the text is gone; only the grey part of the bar warns the reader.
- Hurts: Executive and Manager who scan the numbers; Lead before judgement.
- Evidence: parts:147, 188, 193; groups:204; `packages/shared/src/logic/metrics.ts:41`.
- Principle: match with the real world, visibility of status.
- Do: keep the formula and the column. Add "7 / 400 tested" beside it and show the percentage in grey until the run is complete. Give the run its own state (Not started / In progress / Done) and label the pill "Plan:".
- Size: small, web only (counts are already in the response).

**L3. The grouped view gives no overview, and moving between topics is slow (from about 100 runs).**

- Measured [V]:
  - "Collapse all" in L leaves **one line, "Accessibility 38"**, and the footer still says "1–25 of 3,001, Page 1 of 121" (`list-collapse-all.png`). After Next you see 2 lines. Seeing all 26 topics takes 121 pages at 25 rows, 31 at 100.
  - Topics start on page 1, 2, 7, 9, … 115. The biggest one covers pages 64 to 88. The footer has only Previous and Next, no page number to type, no first or last.
  - After Next the scroll stays at the bottom (2,264 of 3,164 px), so you land on the **last** rows of the new page and scroll about 2,200 px up, every time (`list-after-next.png`).
  - 1,500 px down the page no topic name is on screen; runs without a scenario then show only a code and a build (`list-scrolled-1440.png`). 443 of 3,001 runs have no scenario.
  - Folds are lost after opening a run and going Back (29 rows, folded to 17, back to 29).
- Hurts: Lead and Manager; Viewer who browses.
- Evidence: page:101, 427; groups:23, 83; `paging-footer.tsx:81`. Follows from decision X50, which was right for reading but was taken without this side effect in view.
- Principle: the control must do what its words say; visibility; user control.
- Do: section 7, problem 2. Independent of that: after Next go to the top of the table; keep folds for the session; keep the current topic and sub topic under the column titles.
- Size: small for scroll and folds; medium for the overview (the data already comes from `runs/groups`).

**L4. Compact rows are wider than the screen and drop the facts that matter (all sizes with a long tester name).**

- Measured [V]:
  - Compact makes the Tester column 414 to 447 px instead of about 200 to 275, because name and date may not wrap. The table becomes 1,161 px in a 982 px box at 1280, and 1,161 in 1,142 at 1440 (English). So compact is the only mode that scrolls sideways.
  - At 1280 **Pass rate shows one letter and Judgement is off screen** (`list-compact-1280.png`). A second scroll bar appears inside the page, and a sub topic name breaks into 4 lines (93 px).
  - It hides due date, "overdue", scenario, build, plan title and plan status, with no tooltip. The result text is only in the tooltip of the bar. 129 overdue runs look like any other. RUN-34 exists in 45 plans, so code and document number alone must identify the run.
  - In the flat list compact still needs 81 px per row, because the topic path stays.
- Hurts: Lead and Manager, the people who need many rows.
- Evidence: parts:109, 120-129, 154-172, 188.
- Principle: do not remove needed information to save space; consistency.
- Do: one line per run that keeps a short due date with "overdue", scenario cut to one line with a tooltip, and tested count. Name cut at about 160 px with a tooltip.
- Size: small, web only.

**L5. Normal rows use the width badly, so 2 to 4 of 3,001 runs fit (from about 30 runs).**

- Measured [V]: the scenario is squeezed into about 135 px and takes up to 7 lines; one long scenario makes the row 173 px at 1440 and 205 px at 1280. Next to it the Tester column is 273 px wide with about 100 px empty. The grouped row starts 64 px in. Build has its own line. All 25 plan titles on the first page of M, 19 in L, are cut to one line **without a tooltip**.
- Hurts: everyone who compares runs, mostly at 1280x720.
- Evidence: parts:109 (`max-w-[240px]` with `pl-16`), 145; `list-scrolled-1440.png`.
- Principle: visual hierarchy, information density.
- Even a run with a short scenario is 87 px high, because Plan (number, title, pill) and Tester (name, tested date, due date) also stack three lines.
- Do: build on the line of the code; plan pill on the line of the document number; tested and due date on one line; scenario at most 2 lines with a tooltip and the spare width; indent 64 to about 36 px. My estimate, not measured: 64 to 76 px for most rows, so about 6 rows at 1440 instead of 4. Nothing is removed.
- Columns can be shown, hidden and pinned, but not resized or reordered. Let the user drag widths, as on Test cases (`column-resizer.tsx` exists). Reordering is not worth building for six columns.
- Size: small, web only; needs a picture for approval.

**L6. Search finds less than people expect (from about 50 runs).**

- Measured in L [V]: "Tester Romeo" 0, "Accessibility" (a topic on the screen) 0, "1.1.8.28" (a build on the screen) 0. The words are matched as one phrase: "Smoke" 387, "smoke regression" 0, "RUN-34" 48, "RUN-34 08-056" 0.
- The hint is cut to "Search run, scenario, plan or su" (281 px box) at both sizes, so the limits are not readable. The Thai hint is cut too.
- The empty state offers "Clear filters", not the reason.
- Hurts: everyone, first of all Testers who look for "my RUN-34 in plan 056". Codes repeat between plans: 220 different codes for 3,001 runs.
- Evidence: `apps/api/src/modules/execution/run-list.ts:35-47`; page:349.
- Principle: match with the real world. The Team page already accepts several words.
- Do: every word must match somewhere; add topic, build and tester; shorten the hint to "Search runs" with the full list in a tooltip.
- Size: small, API + text. No database change.

**L7. The order is not shown, cannot be changed, and is not what was agreed (from about 25 runs).**

- What: no sort control and no word about the order. The owner agreed "newest change first" (X49), but recording a result does **not** touch the run, only editing the run or its case list does.
- Measured [V]: of the 376 runs with a result in the last 7 days, 24 are on the first page of the flat list; the lowest is at place 1,227. One run whose last result was less than 6 hours old was at place 550. The exact places depend on the test data; the rule itself is in the code.
- Defects has "Sort: Updated" and Test cases has clickable column titles, so the same action is missing only here.
- Hurts: Tester who wants to continue; Lead who wants the nearest due date.
- Evidence: in `apps/api/src/modules/execution/`: `runs.service.ts:116`, `run-groups.ts:31-46`; `results.service.ts` never updates the run.
- Principle: consistency, user control.
- Do: "Sort: Last result / Due date / Test ID / Least tested" with the choice in the URL. "Last result" can be read from the results.
- Size: medium, web + API. A stored "last result" time would need a database column; at 3,000 runs it is probably not needed (not measured).

**L8. New test run: typed work is lost, and the button is below the fold (all sizes).**

- Measured [V]:
  - Esc closes the form at once with everything typed, no question; opening again starts empty. Six other forms got a warning on 2026-12-24 (`use-close-guard.ts`), this one did not.
  - The form is 1,106 px high. "Create test run" is at y 1,063 in a window of 720 (1280) or 900 (1440), so it is never visible at first (`list-new-run-1280.png`).
  - With one plan filtered, the dialog still asks for the plan (24 open plans in the list).
  - The number of cases that the run will get is not shown before it is created.
- Hurts: Lead and Tester.
- Evidence: `new-run-dialog.tsx:27-40, 54`; `apps/web/src/features/plans/new-run-form.tsx:372`.
- Principle: error prevention, remember what the user already told us.
- Do: use the existing close guard; keep Cancel and Create fixed at the bottom; prefill the plan when exactly one is filtered; show "14 cases will be added" (needs a count from the API).
- Size: small, web only (the count: small, API).

## 6. Minor

All are small and web only, unless noted. At the end of each: how it was checked, who it hurts, principle.

- **m1.** "+N more" lets you remove a folded filter but not change it; a visible chip can be changed. Two chips stay visible, the rest fold (bar:45, 167; `list-more-filters.png`). _[V] Everyone who filters; efficiency of use._
- **m2.** All 59 plan names in the Plan menu are cut without a tooltip, so "1.1.8 regr…" repeats; the menu is 288 px wide (`value-menu.tsx:72`; `list-plan-menu.png`). _[V] Lead, Manager; recognition._
- **m3.** The Tester menu is alphabetical and 11 of its 31 lines have 0 runs (viewers, developers, leads). Of the first 8 lines, all you see without scrolling, 6 are zeros. Put people with runs first. _[V] Lead, Manager; order by relevance._
- **m4.** Topic takes one value, the other menus take several (page:213). Nothing says so; the ticks look the same. _[V] Lead, Manager; consistency._
- **m5.** The Tester list of New test run has 30 people in a plain list without search and includes viewers. The server only checks that the person is active (`user-refs.ts:61`), so a run can be given to someone who cannot record results [C]. The form defaults to the lead who creates it. _Lead; error prevention._
- **m6.** Two of three items in the row menu repeat links that are already in the row (parts:227). Only "Copy link" is new. "Open report", "Rerun" and "Edit" are only on the run page. _[V] Lead, Tester; efficiency of use._
- **m7.** If the group totals fail to load, the header shows the number of rows on the page as if it were the total: "Accessibility 25" instead of 38, with no message (`run-group-layout.ts:71-76`; `list-groups-error.png`). _[V, failure simulated] Everyone; honest system status._
- **m8.** `?page=999` shows an empty table while the footer says "3001–3001 … Page 121 of 121". Happens with an old link after runs are deleted (`paging-footer.tsx:40`). _[V] Everyone with an old link; system status._
- **m9.** Changing the grouping keeps the page number, so page 40 shows other runs (page:442). Grouping is kept per browser and not in the URL, so a shared link with `page=` can show a colleague different runs. _[V] Everyone who shares links; consistency._
- **m10.** The footer already says "26–50, Page 2" while page 1 is still shown, and the spinner is at the top of the table, out of view when you pressed Next at the bottom (`list-controls.tsx:139`). _[V] Everyone; system status._
- **m11.** CSV: no scenario, release, remark or link to the run, although the scenario tells runs apart (`runs-csv.ts:10-33`). For 2.6 s the only feedback is a grey button; no "saved" message. _[V] Manager, Executive; feedback._
- **m12.** "Choose a suite to filter its cases." is English in Thai (`new-run-form.tsx:228`; `list-new-run-th.png`). _[V] Thai users; consistency._
- **m13.** Keyboard: after picking a field in "+ Filter" the focus falls to the page body, and the first Tab goes to the back button, the second to the search box. Typing "tester" and Enter does nothing. The list says `role="menu"` but arrow keys do not move (bar:262-269) [V]. This bar is shared, so one fix helps every list. _Keyboard users; WCAG 2.4.3 focus order._
- **m14.** Screen reader: the table has no name; group rows are plain rows, so level and "belongs to" are not announced; "Actions for RUN-34" repeats when several plans have a RUN-34. The 77 links and buttons per page make Tab slow. 40 Tabs to the first run without the skip link. _Screen reader and keyboard users; WCAG 1.3.1. [V for names and counts; not tried with a screen reader]_
- **m15.** Export CSV has the same weight and place as View and stands before it, although it is rarely used. It could move into a "⋯" menu, or stay with a quieter style. _Everyone; visual hierarchy. A matter of balance, low priority._
- **m16.** Runs without any result and with only blocked cases differ as "—" and "0.0%". Correct, but no hint explains it. _[C] Executive; help in place._

## 7. Options for the two most important problems

**Problem 1: finding runs that need action (L1, L7).**

|      | A. Quick views + new filters                                                                                        | B. Filters only                                              | C. Summary tiles above the list                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------- |
| What | Pills with counts: All, Mine, Not finished, Overdue, No tester, Has NG. Plus Release and Run state under "+ Filter" | Release, Run state, Overdue, No tester only under "+ Filter" | 5 large numbers on top; click to filter                             |
| Good | One click; same pattern as Defects; counts show the problem at once                                                 | No new line; smallest change                                 | Strong for executives                                               |
| Bad  | One more line, or a tighter first line at 1280                                                                      | 3 to 4 clicks; the need stays hidden                         | Takes about 80 px where only 2 to 4 rows fit; repeats the Dashboard |

**Suggested: A.** Default view stays "All", so nothing disappears without a word; the last chosen pill can be remembered. "Has NG" reopens the board 2A decision, so **ASK**; the other pills do not.

**Problem 2: overview of topics (L3).**

|      | A. Collapse all = real overview                                                                                 | B. Topic list at the left                                         | C. Load runs when a group opens                                        |
| ---- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------- | ---------------------------------------------------------------------- |
| What | "Collapse all" shows all 26 topics with totals from `runs/groups`. Opening a topic shows its runs, paged as now | Fixed list of topics with counts beside the table; click = filter | The version before 2026-12-03                                          |
| Good | Does what the words say; data is already loaded; normal reading stays as decided                                | Always visible; one click to any topic                            | Short page, no jumping                                                 |
| Bad  | Two states to explain (overview / list)                                                                         | Takes about 220 px, and 1280 has none to spare                    | Reopens X50; several runs of different topics cannot be read in one go |

**Suggested: A.** It keeps decision X50 for the open list. On the 1280 screen B would force sideways scrolling.

## 8. Order of work I would propose

1. **Small, web only, no new look:** L8 close guard, fixed button, plan prefilled; scroll to top after Next; tooltips; m7, m8, m12, m13; in compact rows, let long names break or be cut so that the table fits again.
2. **Small, API:** L6 search.
3. **Needs a picture and approval:** L1 quick views and Release (A), L3 overview (A), L2 tested count and run state, L4 and L5 row layout together, L7 sort.
4. **Ask the owner:** "Has NG" (board 2A), ticking several runs (6C), sort by last result (X49).

If more columns come later (release, due date, state, time), 1280 has only about 100 px to spare (the column minimums add up to about 874 of 982 px). So let L5 and column widths come first, and add new columns switched off by default under View.

## 9. Not checked

- The part about roles, workflow and scale has its own notes in this folder (release and overdue filters, "Collapse all" and the release preset appear there too; count them once).
- Real screen reader, zoom at 200%, phones, print. Handing a run to a viewer was read in the code, not submitted.
- The list with sign-offs or environment lists (not in the test data).
- Data of real teams: whether a project really reaches 3,000 runs is unknown; M (300) is the likelier size.
