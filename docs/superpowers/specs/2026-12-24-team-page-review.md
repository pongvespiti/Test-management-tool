> Review only, waiting for the owner. Nothing here is approved. Sketches: `docs/mockups/drafts/team-page/`.
> Screenshot names refer to a temporary review copy that is not kept.

# Team page: verified and merged review (committed HEAD 27944e7)

R = `(review copy)/`. [V] = I repeated it in the review copy or reread the code. [R1] = measured by report 1 only. P1 / P2 / P3 = 8 / 300 / 2,000 runs in one release. P3 is a stress case; whether a real release gets that big was not checked.

Shorthand: tree = apps/web/src/features/topics/topic-tree.tsx; page = apps/web/src/features/team/team-page.tsx; svc = apps/api/src/modules/topics/topics.service.ts; dlg = apps/web/src/features/team/assign-run-dialog.tsx; load = apps/web/src/features/reports/workload.tsx.

I changed nothing in /home/user/tmt-next. My review servers are stopped and both ports refuse connections. The temporary database rows I added were removed again.

## 1. Verdict suggestion

**Pass, but should be improved (ผ่านแต่ควรปรับปรุง). Critical 0, Major 8, Minor 16.**

- **Tens of runs:** good and ready to use, except that M1 and M2 can mislead at any size.
- **Hundreds:** every task can be done, but slowly and with the context out of sight.
- **Thousands:** still works, but it is slow and about 146 screens long. Not a comfortable tool at that size.

Why no Critical: no main task is impossible, stored data is right, and roles are enforced. Report 1's C1 and C2 become Major. C1 also follows owner decision 6C.

## 2. Keep

- Topic > suite > run structure with summed counts, and result bars that compare at a glance (`team-p1-en-1440-full.png`).
- Load table: sortable real table, untested in bold, NG in red, remaining hours, click a person to filter.
- Release, person and quick filter are in the URL, so a view can be shared.
- Search takes several words and the counts are summed again for what is shown.
- After a save: scroll, folds, search and filters stay [R1]; related screens refresh (services/topics.ts:40-50).
- The server enforces rights: viewer and tester get 403 on topics plus a clear message [V].
- The assign dialog preselects the real tester and keeps an untouched due date; the 409 message is clear [V].
- The API is not the bottleneck: 114 ms for 2,000 runs [R1], with a fixed number of queries (svc:87-125).
- No sideways page scroll. Grey text contrast 5.36 and 5.75, above 4.5 [V].

## 3. Owner decisions, not defects

| Decision                                                    | Effect on this review                                                     |
| ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| 6C: one run at a time, button only on run rows              | Selecting several runs reopens it, so ASK                                 |
| 7A: edit and delete stay on the plan page, no "⋯" menu      | A row menu reopens it; I do not recommend one                             |
| 4A / 5A: row greys and where bars appear                    | Keep                                                                      |
| 2A: "open My work" icon on hover only                       | Keep                                                                      |
| R5c: release chip without ×, "View options" with one choice | Accepted. The menu only becomes useful once it gets real options (M4, M7) |
| Board has no column titles in Topics                        | Adding them changes the approved board, so needs a mockup                 |
| Shared saved views after the pilot (X50)                    | Keep that order                                                           |

Extra facts:

- The approved board (`Cmp_Team.png`) shows the **state pill on run rows**, and **keeps the tester visible with a Person filter on**. The page differs on both, and I found no recorded decision for either.
- "Not handed out yet" and the Unassigned load row are additions still waiting for his acceptance (PENDING A16).

## 4. Critical

None.

## 5. Major

**M1. Person view gives a misleading picture (all sizes).**

- What: picking a person hides the tester, counts only that person's cases, and can mark a run "Done" when it is not. Change is still offered on other people's runs, and "Not handed out yet" disappears.
- Evidence [V]:
  - Causes: tree:185 and 321; svc:80-92, 132, 190-191; page:107-112 and 223.
  - R0115 is listed under user 05 with an empty tester cell; its real tester is user 22.
  - R0233 shows "1 OK, Done" while the whole run has **12 untested**.
  - Across all people in P2, **20 rows say Done on an unfinished run** and 4 hide that the run is overdue.
- Softened: the dialog does show the real tester, so the change is not fully blind.
- Principle: visibility of status, mode error. Hurts: Lead, Manager.
- Do: always show the tester. Label it "1 of their cases done · run 18 of 30". Take the button rule and "no owner" from the whole run.
- Size: small to medium, web + API (add whole-run state and counts). No database change.

**M2. "What has no owner" is overstated, and some buttons always fail (all sizes; grows).**

- Evidence [V]:
  - P3 lists 274 runs without a tester. Only **175** can be handed out: 76 are done and 23 are in completed plans.
  - 154 open runs in completed plans show Assign or Change, and saving returns 409 PLAN_LOCKED. `planStatus` is already in the DTO (svc:140) but unused.
  - Unassigned filter and bottom card repeat the same runs. The card has no link or button (page:243-260) and starts at y 21,068 in P2 and 119,743 in P3.
  - Load leaves out completed plans (reports.service.ts, workload query); Topics does not. The two cards therefore count different work.
- Principle: error prevention, consistency. Hurts: Lead, Manager.
- Do: Unassigned = no tester, not done, plan open. On completed plans show "Plan completed" instead of the button. Keep the suites without runs, which only this card shows; move them up as a count that opens a list.
- Size: small, web only.

**M3. The page cannot answer "who can take this?" (from about 10 people).**

- Evidence:
  - People with no open work do not appear in Load or the Person filter (load comes from run cases only; page:85, 99) [V code, R1 run].
  - The assign list shows only name and username, sorted by name, with no search. 61 entries, about 12 visible (user-select.tsx:44-47, `assign-list-p3.png`).
  - Load has no overdue column (WorkloadRowDTO, dto.ts:1251), so "who is late" is missing.
  - **Missed by both reports, overlapping releases:** I split P2 into two active releases. The page opened the one that started last and showed user 05 with **30 untested**. The other release held **69**; the real total is **99**. Nothing named the other release [V, `overlap-default.png`]. Cause: `pickRelease` (dashboard.service.ts:38-45). The dashboard card is limited to one release as well.
- Principle: support the decision where it is made. Hurts: Lead, Manager, Project Manager.
- Do: list all testers and leads including zero load; add Overdue and "Other active releases"; show open work in the picker, with search.
- Size: medium, web + API. No database change.
- Limit: load across two different TMT _projects_ is not available either. That would be a new cross-project view and a separate decision.

**M4. Context is lost while scrolling, and the main work sits low (from about 50 runs).**

- Evidence [V]:
  - 0 sticky elements. P2 is 22,964 px (about 25 screens) and P3 is 131,013 px (about 146).
  - Topics start at y 1,579 in P2 and 3,109 in P3, because Load has no height limit.
  - After clicking a person the scroll stays at 0 and only the row highlight changes.
  - Runs without a scenario show only code and document number (`mid-p2-en-1440-z1.png`).
  - No column titles and no fold all.
- Principle: recognition over recall, feedback. Hurts: Lead, Manager.
- Do: sticky filter bar + column titles + current topic and suite. Limit Load to about 8 rows with "Show all N". Fold all / open all. Show the picked person next to a visible result.
- Size: medium, web only; needs a mockup.

**M5. State and "Overdue" are missing on the rows that need action (all sizes).**

- Evidence [V]: the button replaces the pill (tree:200). With the Overdue filter in P2, **0 of 40 run rows contain the word "Overdue"**; only the date is red. Topic headers never show overdue (tree:303), so folding hides it.
- Principle: do not rely on colour alone (WCAG 1.4.1); differs from the board. Hurts: Lead, Manager, colour-blind users.
- Do: state pill and button side by side in a wider last column; overdue count on topic headers.
- Size: small, web only.

**M6. Handing out many runs is slow (from about 20 runs).**

- Evidence: 4 clicks per run, so 80 clicks and 20 dialogs for 20 runs [R1]. The dialog is also thin: code only, no suite, scenario or case count (dlg:54-58) [V].
- Principle: efficiency of use. Hurts: Lead, Manager at the start of a release.
- Do: **ask the owner** whether to reopen 6C as "tick several runs, give to one person", keeping the button on each row. The dialog text can improve without asking.
- Size: medium, web + API (one batch call with a per-run result). No database change.

**M7. Everything is drawn at once (thousands; acceptable at hundreds).**

- Evidence:
  - DOM nodes: 9,717 in P2, **56,603 in P3** [V]. First view of topics: about 1 s against 2.2 s [V].
  - P3: up to 0.8 s per key, 0.8 s to open the dialog, 1.7 s per save, 977 KB of JSON [R1].
  - No paging in the query, and all topics start open (svc:87-105, tree:278).
- Principle: response time, progressive disclosure.
- Do: step 1, fold topics when there are many and draw only what is near the screen (`useVirtualizer` is already used in run-case-list.tsx). Step 2, only if real data needs it: reuse the grouped, server-paged pattern of Test runs (`runs/groups`).
- Size: step 1 medium, web only. Step 2 large, web + API.

**M8. Too few filters, and the place is lost (from about 50 runs).**

- Evidence:
  - Only Person is under "+ Filter" (page:89-105); Test runs offers seven [V]. The API already accepts topic and suite (execution.ts, `topicsQuerySchema`).
  - Unassigned and Overdue exclude each other and show no counts.
  - Search text and folds are local state (page:65, tree:278), so both are lost on reload and after opening a run and going Back [R1].
- Principle: user control, recognition. Hurts: Lead and Manager checking runs one after another.
- Do: add Topic, Suite, State, Plan, Build and Due; counts on the quick filters; let them combine. Put search in the URL and folds in the session.
- Size: medium, mostly web only.

## 6. Minor

1. **Former member or non-member admin:** they are in Load, but clicking gives 422 and the Topics card becomes an error box [V]. Workaround: search the name. Fix this first. API, small.
2. A run with no tester opens with an active blue "Take back" button; pressing it writes a false log entry (dlg:84-86, svc:249-252). A test fixes this behaviour. Web + API, small.
3. **"untested" is cut first:** suite results are cut on 50 of 52 rows even at 1920, because the column stops at 280 px (tree:26) [V]. A tooltip exists. Put untested first or give it its own column. Web, small; high value.
4. Suite names (18 of 52 at 1440) and tester names (94 of 264 at every width) are cut **without a tooltip** [V]; tree:189, 229.
5. Date-only changes are logged as "Gave run…"; the previous tester is not told (svc:249-271).
6. Cases assigned one by one stay with their person after Change, and the dialog does not say so (svc:235-242). In P2, 6 of 27 open runs without a tester were partly assigned this way, none fully.
7. An invalid `?release=` also hides the release chip, so there is no way out on the page [V, `bad-release.png`].
8. The release is dropped from Dashboard Workload to Team (dashboard-page.tsx:344) and from Team to My work (load:224).
9. "Clear all" does not show for search or a quick filter alone; the empty state has no clear button [V].
10. Filters replace browser history, so Back leaves the page state instead of undoing the filter [V].
11. Keyboard: first opening of the dialog puts focus on Due date, not Person [V]. Under Unassigned, focus falls to `main` after a save [R1]. 88 Tabs to reach search in P2 [R1].
12. Accessible names: all buttons are just "Assign" or "Change" without the run code; the tree has no table meaning for screen readers (code only).
13. "In progress" and "Overdue" wrap in the 120 px column, so 29 of 52 suite rows grow from 39 to 67 px [R1].
14. Workload is requested twice on every first load, once without a release (page:64) [V].
15. Help text still speaks of giving a "topic" (page-help-content.ts:481) and My topics of giving "suites"; since 6C it is a run.
16. Load needs sideways scroll at 1280 (942 of 1,001 px), and at 200% zoom the assign button is off screen [R1, zoom simulated].

## 7. Dropped or corrected

- **"In Thai the picker shows English": wrong.** The dialog passes translated text (dlg:70); on screen it reads "ไม่มีใคร (เอารอบทดสอบคืน)" (`verify/shots/dialog-th.png`).
- "The lead changes a run without seeing who holds it": overstated; the dialog shows the tester.
- "View options does nothing" and "icon invisible until hover": owner decisions R5c and 2A.
- P2 "42 unassigned" is now 36 (27 open), because report 1's tests handed some out.
- Two meanings of "owner": true in code, but no fully affected run in the test data, so Minor.
- Repeated avatar initials: comes from the numbered test names.
- Missing index on `testerId`: true, but no measured effect.
- Report 2 cites page:266-281 for the "Not handed out yet" card; the right lines are 238-262.

## 8. Direct answers to the owner's questions

**1. Overall**

- _Layout and hierarchy?_ Good at tens. At hundreds Load pushes the main work down 1.7 screens or more, and "no owner" is last.
- _Easy to understand and start?_ Yes at tens; the subtitles say what to do. Missing: column titles and visible feedback after a person click.
- _Too many elements?_ No. One true duplicate: the bottom card repeats Unassigned. Remove the repetition, not the suites without runs.

**2. Data table**

- _Readable with many columns?_ Five columns are fine. The problem is missing titles and cut text.
- _Column widths?_ Partly. Tester 170, results max 280 and state 120 px are too tight, while the name takes all extra width at 1920.
- _Long text?_ Show untested, state and overdue in full always. Cut names with a tooltip. Show the full scenario in the opened run and in the dialog.
- _Sticky header or columns?_ Sticky header, filter bar and topic: yes. Sticky name column: only if more columns are added.
- _Horizontal scroll?_ None in Topics from 1280 up; keep it so. Load scrolls a little at 1280 and can be tightened. If columns are added, use scroll with a fixed name column.
- _Column visibility and customising?_ Not needed for five columns. Add show/hide with the shared pattern when optional columns arrive (Plan, Build, Remaining time, Last activity). Resizing: not now.

**3. Actions**

- _Show all or group?_ One button per row is right. A bulk bar should appear only when rows are ticked, if 6C is reopened.
- _Primary and secondary clear?_ Mostly. Exceptions: "Take back" as the active primary, and Assign and Change looking equal although Assign is the urgent one.
- _Row action form?_ Keep the single visible button (7A) with the state beside it.
- _Duplicate or confusing?_ Yes: Unassigned against the bottom card, buttons on completed plans, and Change on another person's run in person view.

**4. Search and filter**

- _Convenient?_ Search is good. Filters are thin: one field, no counts, cannot combine.
- _Group or hide advanced filters?_ Yes, with the existing "+ Filter": quick filters visible, the rest behind it.
- _Saved filters?_ Not now. A shared link covers release, person and quick filter already; add search and the new filters to the URL first. Shared views wait until after the pilot (X50).

**5. Navigation and workflow**

- _Access and page changes?_ Links are there, but search, folds and sometimes the release are lost.
- _Too many clicks?_ One run: no (4). Many runs: yes (80 for 20).
- _Per role:_

| Role                         | Answer                                                                                                                                          |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Tester                       | Correctly closed; My work gives own topics                                                                                                      |
| Lead                         | Supported, slow for many runs                                                                                                                   |
| Manager                      | Can hand out runs but cannot create them (`writePlans`), so "no run yet" is a dead end. Show who can create one                                 |
| Project Manager              | No separate role in code. The owner's 2026-12-24 notes (B27, checkpoint) use "project manager" for the **manager** role, so treat it as Manager |
| Executive, Authorized Viewer | No such role; nearest is viewer. Dashboard gives topic progress, overdue and workload; the Team page is closed                                  |

**6. Scalability**

- _Tens to thousands?_ Tens good; hundreds usable but tiring; thousands slow. See M4 and M7.
- _More columns or functions later?_ The fixed five-column grid (tree:26-28) cannot hide or pin columns, and the last column holds only one thing. New columns would squeeze names first.
- _A way to handle it without complexity?_ Yes: folded topics with summary counts, sticky context, filters with counts, and drawing only visible rows. All these patterns already exist in TMT.

## 9. Suggested order

1. **Trust fixes, about small size, mostly web:** M1, M2, M5, Minor 1-4, 7, 8, 15. No question to the owner except showing the restored state pill.
2. **Mockup first:** M3 (load, overdue, other releases), M4 (sticky, short Load), M8 (filters).
3. **After his answers:** M6; M7 step 1. M7 step 2 only with real numbers.

**Questions for the owner**

1. Reopen 6C for ticking several runs?
2. When releases overlap, should Load show the chosen release with the other active work beside it (my suggestion), or all active releases together?
3. Should viewers and executives get a read-only Team page? They already read load per person through the dashboard and API (viewer gets 200 on workload, 403 on topics) [V].

## 11. Not checked

- Real browser zoom, screen reader, Firefox and Edge, print, slow network, several leads saving at once.
- Real team size and runs per release; that decides whether M7 step 2 is needed.
- Behaviour with overlapping releases beyond one simulated split. I did not open the picture of it; the numbers come from the page text.
- Whether My work's waiting list covers both overlapping releases (my check did not reach it).
- Keyboard focus after a save, click counts, and P3 typing and save times: from report 1, not repeated.
- "1.1.8 and 1.1.9" was read as two releases; two TMT projects would need the separate view named in M3.

## Options: three design approaches compared, and a recommendation

I changed nothing in /home/user/tmt-next. All files I made are in the `options/` folder. Labels: **[M]** = measured in my HTML sketch. **[Review]** = from the verified findings. **[Code]** = read at HEAD 27944e7. **[Est]** = my estimate. The sketch numbers describe layout, not the speed of the real app.

## 1. Problem and rules

**Problem:** with 300 runs or more, a lead must answer "what has no owner, who can take it, what is late" and then hand out the work. Today the context scrolls away, Load pushes the topics down, and every hand-out opens a dialog (M3, M4, M6, M7).

**Same scene in all three pictures**

- Release 1.1.9 with 1.1.8 also active, 24 Dec 2026, 25 people, 12 topics, 300 runs.
- The 5 runs without a tester in "02 Modbus system test" are waiting, and "นภา" receives them.

**Sums checked by script [M]**

- 300 runs, 27 without a tester and 30 overdue.
- Untested: 2,287 cases = 1,836 held by people + 451 without a tester. All three approaches show the same totals, because they use one data file.
- "No owner" uses the corrected rule from M2: no tester, not done, plan open.

**Pictures (2880x1800)**

- A: `docs/mockups/drafts/team-page/A.png`
- B: `docs/mockups/drafts/team-page/B.png`
- C: `docs/mockups/drafts/team-page/C.png`
- **Recommended, A + "แจกให้" bar:** `docs/mockups/drafts/team-page/A-give.png`
- A scrolled, with the titles staying in place: `docs/mockups/drafts/team-page/A-scrolled.png`

Checks at 2,000 runs and at 1280 px are in the same folder: `n2000-A.png`, `n2000-A-all.png`, `n2000-B.png`, `n2000-C.png`, `w1280-A.png`, `w1280-B.png`, `w1280-C.png`. The HTML files are `A.html`, `B.html` and `C.html`. I opened and checked A, B, C, A-give, A-scrolled, `n2000-C`, `w1280-A` and `w1280-C`. The other four were only measured.

## 2. The three approaches

**A. Topic first (today's table, improved).**

- Load becomes a short strip: most work, most overdue, who can take more. The full table is one click away.
- Filter bar, column titles, current topic and current suite stay in view while scrolling.
- Topic rows can be folded and show untested, overdue and no-owner counts.
- The state pill and the button sit side by side.

**B. Person first (two panes).**

- Left pane: everyone with their load in 1.1.9 and 1.1.8, plus "ยังไม่มีคนรับ" and "ยังไม่มีรอบ". Right pane: the runs of whatever is picked.
- "แจกให้" bar: pick a person once, then each row has one button, "ให้ นภา".

**C. Topic x person matrix.**

- Each cell shows untested cases, with a red corner when something is overdue. "ยังไม่มีคนรับ" has its own column.
- Clicking a cell opens its runs below, where several can be ticked.

These are three organising ideas: work, people, and the crossing of both. The way of handing out (dialog, bar or ticks) is a **separate choice** and fits any of the three layouts.

### Where today's information goes

| Information                                 | A                                         | B                                                    | C                                  |
| ------------------------------------------- | ----------------------------------------- | ---------------------------------------------------- | ---------------------------------- |
| Run code, tester, due date, state, untested | on the row                                | on the row                                           | on the row, after a cell click     |
| Full results                                | on the row                                | on the row                                           | on the row; topic total in tooltip |
| Plan document no.                           | on the row                                | on the row                                           | on the row                         |
| Build                                       | on the row                                | **tooltip only**                                     | on the row                         |
| Scenario                                    | cut only when long, with tooltip          | **cut on 14 of the 27 rows shown** [M], with tooltip | cut only when long, with tooltip   |
| Load: untested                              | strip (top people), 1 click for all       | visible for everyone                                 | visible for everyone               |
| Load: NG, remaining time                    | 1 click (table)                           | visible per person                                   | 1 click (switch)                   |
| Load: run cases, executed, last 7 days      | 1 click (table)                           | 1 click (table)                                      | **no place yet**, needs a table    |
| Sections and cases                          | open the run                              | open the run                                         | open the run                       |
| Suites without runs                         | count and link at the bottom of the table | left pane                                            | link                               |
| New: overdue per person, 1.1.8 load         | strip, full in table                      | visible                                              | visible                            |

## 3. Comparison

### Rows on one screen (1440x900, fully visible, below the fixed titles)

|                 | Today, 300 runs [Review]         | A                                        | B                           | C                                  |
| --------------- | -------------------------------- | ---------------------------------------- | --------------------------- | ---------------------------------- |
| First screen    | 0 runs (topics start at y 1,579) | 7 runs + 2 topics                        | 6 runs + 10 people          | **12 topics x 25 people** + 2 runs |
| After scrolling | 11 runs, no titles               | 11 runs **with titles, topic and suite** | 7 runs + 13 people          | not measured                       |
| Page height     | 22,964 px                        | 1,442 px (one suite open)                | 2,858 px (27 no-owner runs) | 1,055 px                           |

"A + แจกให้" shows 5 runs on the first screen and 7 after scrolling [M]. The suite rows cost space when a filter leaves only 1-2 runs in each. In the final mockup, show the suite name inside the run row while filtered. That should give about 8 [Est].

### Clicks

One click = one press; opening a list and picking from it = 2. Scrolling is not counted.

| Task                                                | Today           | A                 | B               | C                         |
| --------------------------------------------------- | --------------- | ----------------- | --------------- | ------------------------- |
| Hand out 20 no-owner runs to one person, dialog     | 81              | 81                | 81              | 86 (6 cells)              |
| Same, "แจกให้" bar (**one run at a time, fits 6C**) | -               | **23**            | **23**          | 28                        |
| Same, ticking rows (**reopens 6C**)                 | -               | 24                | 24              | about 20-30               |
| See which topics have overdue work                  | 1 + long scroll | 0                 | 1               | 0                         |
| List the overdue runs                               | 1 + long scroll | 1                 | 1               | 1 per cell                |
| See one person                                      | 1 + long scroll | 1 (in strip) or 2 | **1**           | 1                         |
| See what has no owner                               | 1 + long scroll | count 0, list 1   | count 0, list 1 | count 0, list 1 per topic |

Counts:

- Dialog = 1 filter + 20 x 4.
- Bar = 1 filter + 2 to pick the person + 20.
- Ticks = 1 + 20 + 2 + 1.

**Main finding:** the way of handing out decides the clicks, not the layout. The bar cuts them by about 70% and does not appear to need 6C reopened, because each press still gives one run from its own row.

### At 2,000 runs (60 people, 20 topics) [M]

|               | A                                                                   | B                                           | C                                                                                  |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------- |
| Page height   | 2,268 px with topics folded; **105,103 px if all opened**           | 14,442 px (187 no-owner runs)               | 1,614 px                                                                           |
| Page elements | 1,191 folded; 53,882 all opened                                     | 5,578                                       | 2,278                                                                              |
| Holds up?     | Yes, if topics start folded and only rows near the screen are drawn | Yes for one person; "ทุกคน" has A's problem | Grows with people, not runs. 60 people need sideways scrolling: about 24 names fit |

Today at 2,000 runs: 131,013 px and 56,603 elements [Review].

### Fit per role

| Role                                     | A                                                                | B                                              | C                                                      |
| ---------------------------------------- | ---------------------------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------ |
| Lead                                     | Good for both progress and handing out                           | Best for handing out                           | Good overview, weak for handling runs                  |
| Manager (project managers use this role) | Best: topic progress, overdue and no owner together              | Weaker: topic progress is hidden behind people | Best at-a-glance picture                               |
| Tester                                   | Page stays closed; My work serves them                           | same                                           | same                                                   |
| Viewer, Executive                        | Closed today. If he allows it, A works read-only without buttons | Shows people one by one, sensitive             | Most suitable summary, but also compares people openly |

### Consistency, width, work, risk

|                     | A                                                                                                                                                                                                      | B                                                              | C                                                                                           |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| Sister pages [Code] | **Closest.** Test runs already has Topic > Sub topic folding, Expand all / Collapse all and group totals (`run-groups-table.tsx`); Test cases has the sticky header (`stickyHead` in `case-table.tsx`) | Defects and Test cases use panes (`PaneResizer`)               | Similar to the Function support matrix, but nothing like it for work                        |
| At 1280 px [M]      | Fits after narrowing two columns; the strip needs one name fewer                                                                                                                                       | **Does not fit:** page 1,353 px wide, needs a pane that closes | Fits, but the three-digit totals touch                                                      |
| Web work [Est]      | Medium                                                                                                                                                                                                 | Large                                                          | Large                                                                                       |
| API work [Est]      | Small to medium: overdue, other releases, people with zero load                                                                                                                                        | Same                                                           | Medium to large: same + topic x person totals                                               |
| Database            | None                                                                                                                                                                                                   | None                                                           | None                                                                                        |
| Main risk           | Long table if everything is opened                                                                                                                                                                     | Too tight for more columns later                               | Colour and small numbers, hard for keyboard and screen reader, breaks above about 25 people |

## 4. Recommendation: A, plus B's "แจกให้" bar

The owner can see this exact combination in `A-give.png`.

**Why**

1. A is the only layout that serves both jobs, progress by topic and handing out, with the full run row.
2. It keeps the approved board structure (topic > suite > run, one button per row) and matches Test runs, so nothing has to be relearned.
3. The bar gives the biggest saving (81 to 23 clicks) using today's single-run API call.
4. It has the most room for later columns. B is already full at 1440.

**Not chosen**

- **B as the main page:** too narrow, and topic progress is hidden. Its best ideas move into A: the bar, a people list sorted by lightest load, and the 1.1.8 load.
- **C as the main page:** needs two steps to reach a run. It could later become a read-only summary in Reports or Dashboard, only if someone asks for it.

**Rules for the bar, so that speed does not cause mistakes**

- "ให้ นภา" appears only on open runs without a tester. "เปลี่ยน" still opens the dialog, since it takes work from someone.
- The button always carries the person's name, so the mode cannot be missed.
- After a press the row **stays in place** as "ให้แล้ว · เลิกทำ" until the filter changes. If rows jumped up, a second quick press would give away the wrong run.
- Undo returns the run, but the notification has already gone out. Delaying notifications for a few seconds would be extra API work.
- Each save now refreshes 7 groups of data (`services/topics.ts`) and took 1.7 s at 2,000 runs [Review]. The row must update at once and the refresh should wait until the lead pauses.
- The bar's person list needs search and shows load in both releases.

**How it differs from Test runs:** Test runs lists every run with verdict and pass rate. Team answers who holds what, who can take more, and hands it out. Reuse the shared pieces and do not copy verdict or pass-rate columns into Team.

**Effect on UX:** no-owner and overdue counts visible on arrival, titles and topic always in view, about 58 fewer clicks per 20 runs, no loss of information.

**Effect on development:** mostly web, reusing `FilterBar`, `QuickViews`, `ExpandToggle`, the look of `BulkBar` and the `stickyHead` logic. The tree is not a real `<table>` and sits in an `overflow-x-auto` box, so `stickyHead` does not work on it as is. Build it as a table with the shared component, which also helps screen readers. Sticky topic rows are new. My work uses the same tree, so it must be retested.

## 5. Step order

| Step                             | What                                                                                                                                                                                                                                                                  | Size               | Needs his answer?                          |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------ | ------------------------------------------ |
| **1. Trust fixes, useful alone** | Tester always shown in person view; "ยังไม่มีคนรับ" counts only runs that can be handed out; no button on completed plans; state pill beside the button; the word "เลยกำหนด" on rows and a count on topics; untested in its own column; former-member error (Minor 1) | Small, mostly web  | Only to confirm the pill beside the button |
| 2. Keep context                  | Column titles, sticky bar and topic, fold all, topics start folded when there are many, Load strip with full table                                                                                                                                                    | Medium, web        | Yes, approve the mockup                    |
| 3. "แจกให้" bar                  | Bar, name on button, undo, searchable people list with load                                                                                                                                                                                                           | Medium, web        | Yes, same mockup                           |
| 4. Who can take more             | People with zero load, overdue per person, other active releases                                                                                                                                                                                                      | Medium, web + API  | Yes, question 2 below                      |
| 5. Filters                       | Topic, Suite, State, Plan, Build, Due; search in the link; fold state kept                                                                                                                                                                                            | Medium, mostly web | No                                         |
| 6. Only with real numbers        | Draw only visible rows, then server paging                                                                                                                                                                                                                            | Medium, then large | No                                         |

- Until step 4 is done, the strip and the bar can show only the chosen release's load, and must say so.
- If he wants the layout change last, steps 1 and 5 still stand alone.

## 6. What the owner must decide

1. **Layout:** A + "แจกให้" bar (recommended), B or C?
2. **Overlapping releases such as 1.1.8 and 1.1.9:** show the chosen release with the other release's load beside it (recommended, as drawn), or add them together? If these are two TMT _projects_, that is a separate cross-project view.
3. **6C:** is the bar enough (recommended), or does he also want to tick several runs? Ticking saves nothing for 20 runs to one person (24 against 23). It helps when a whole suite or topic goes to one person, and would need a new API call.
4. **Load strip:** is it fine that the full table opens with one click and the page remembers it?
5. **Read-only Team page** for viewers and executives: yes or no? Not needed for steps 1-3.

## 7. Limits

- The sketches are pictures; the buttons do not work. Clicks were counted from the designed steps, not tested with people.
- In the sketch data, the completed plans contain only finished runs, so the "Plan completed" text is not shown.
- Load is by run tester only; cases assigned one by one to another person are not modelled.
- Not checked: screen reader, real browser zoom, English text widths in the new layout, how a one-click save feels in the real app, and the real number of people and runs per release.
- The 81 clicks for today include 1 for the filter; the review counted 80 without it.
- `n2000-*` and `w1280-*` are checks, not proposals.
