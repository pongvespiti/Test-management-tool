# Rollout of the "New (full redesign)" list design — plan and gap check

Date: 2026-12-02. Owner decision: follow the **New (full redesign)** page of the design canvas
"TMT list redesign mockup" (claude.ai artifact, owner's account) for **every menu**. The canvas is
the approved design; there are no separate mockups to approve before each round, but every round
is still compared against its artboard with a screenshot (Thai and English) and the remaining
differences are reported.

The canvas contains a few real-looking names (people, a unit model, a Jira key). They never go
into the repo: tests, seed and docs keep the generic names (Tester A, ACU-01, TEAM-1 …).

## Gap check of B19 steps 19.1–19.4 against the canvas

| Step                                       | Built                                                                                                                                                               | Canvas (board)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Gap                                                                                                                                                                                                                                     |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 19.1 filter bar + View options (Test runs) | Row 1: search, "Filters" button opening one panel with every picker, "View options". Row 2: chips (max 3, "+N"), Clear filters, count.                              | 2A + 1B + 1C: ONE line: search, chips `Plan: 26TR-…  ×`, dashed "+2 more" (popover listing the folded filters, each removable), "+ Filter" (menu: pick the field, searchable; then tick values, each value with the number of matching rows, "N selected · Clear"), "Clear all", "View" at the right. Date range menu with presets (Today, Last 7 days, This release, Custom). Paging footer on every big list: "1–25 of 128 · Rows per page 25 ▾ · ‹ Page 1 of 6 ›".                                                                                                                                                  | Filter bar must be rebuilt (one line, per-field menus, value counts → new count API). Rows-per-page picker is new (choices must come from the server, not the web). View menu also shows "Saved views: later" (not built, stays later). |
| 19.2 grouped Test runs                     | Grouping chosen in View options (remembered); topics open, sub topics closed; runs load when a sub topic opens; "Show more runs"; Expand/Collapse all at the right. | 2A: segmented "Group by: Topic › Sub topic \| None" on the page with Expand all / Collapse all beside it; summary "5 test runs in 4 sub topics" at the left; group rows show a stacked results bar + pass rate; run rows: Test ID + build, Plan + title, tester avatar + due, results bar + legend ("6 OK · 1 NG …"), pass rate, judgement, row menu "⋯"; ungrouped rows show "Topic › Sub topic" under the ID; paging footer under the table even when grouped.                                                                                                                                                       | Group toggle moves out of View options; results become a stacked bar + legend; add row menu; paging model changes (one paged list in group order instead of loading per sub topic) — API change.                                        |
| 19.3 Defects filter bar                    | Same FilterBar as 19.1 on a table; "Open defects only" toggle; columns in View options.                                                                             | 3A: console, not a table: header "Defects · 3 open", status tabs All / Open / In progress / Resolved, "+ New defect"; search with result count inside; chips "Release is v1.0 ×", "Build is …, +1", Severity, Priority, "+ Filter"; "Group by Status ▾ · Sort by Updated ▾"; rows grouped by status with a severity dot, title, second line "key · severity · run · short text", date; paging footer.                                                                                                                                                                                                                  | Replaced by 19.4 (the page becomes the console). Table columns menu goes away on this page.                                                                                                                                             |
| 19.4 Incident Console                      | Not built. My three mockups A/B/C (`docs/mockups/queues/`) did not follow the canvas — superseded and removed.                                                      | 3A right pane: key, severity, status, title, Workflow steps (New → Open → In progress → Resolved → Closed, done steps ticked), Assignee, Priority, Release, Found in build, Jira, From (run · case), Expected, Actual, buttons: next step (Accept and open / Start work / Mark resolved / Verify and close), Reassign, Open full page; resize handle between list and pane. 3B (phone, technician): "Requests for me", Open · 4 / Done · 7, grouped by stand, bottom sheet with Requested by, Needed by, Note, Accept / Reject or Mark as done. 4F: Stands page "Needs attention" console (All / Problems / Requests). | Build as drawn. Counters, workload panel and "stale" from my A/B/C are dropped (not in the canvas).                                                                                                                                     |

## Rounds (in this order)

Each round: web + any API it needs, tests, real-browser screenshots beside the artboard (Thai and
English), docs, PENDING/roadmap sync, git bundle.

1. **R1 Shared list parts (redo 19.1)** — new one-line `FilterBar` (chips, "+N more" popover,
   "+ Filter" field menu → value menu with counts, Clear all, View), date-range menu (1C), paging
   footer with rows per page (choices from `GET /options`), value-count API for Test runs and
   Defects. Test runs and Defects switch to it.
2. **R2 Test runs (redo 19.2)** — board 2A.
3. **R3 Defects console + technician queue (19.3/19.4)** — boards 3A, 3B, 4F and the Requests tab
   of "Test stands: Bookings, Requests, History".
4. **R4 Test cases** — board 1A (sections, bulk bar, detail pane, paging) + filter menus of 1C.
5. **R5 My work and Team** — boards 2B and Team.
6. **R6 Other lists** — 4A Test plans, 4B Requirements, 4C Devices, 4D Exploratory sessions,
   4E Case reviews, 4G Shared steps / Case sets / Releases.
7. **R7 Detail pages and small menus** — Test run page, Test case, Defect, Test plan, Exploratory
   session, Notifications, Members, Devices library, Admin Users, Stands Bookings/History tabs.

Pages marked "KEEP AS IS" on the canvas (Dashboard, Reports, run report, topic summary, plan form,
Import, Settings, API tokens, Projects, device QR page, stand import) are not changed.

## Points that need the owner (see PENDING)

- My work (2B) "Log time" and "Time spent": owner decided 2026-12-02 to build them as drawn
  (this replaces the old "no manual hour logging" decision); needs a new table.
- Decided 2026-12-03: the canvas colours replace theme B's (done in R1). The canvas uses its own colours and font sizes (blue #2552D9, page #F4F5F7, radius 12) which
  differ slightly from the approved theme B (#2457d6, #eef2f8, radius 0.75rem).

## Status

- 2026-12-02: comparison page "Check 19.1–19.4: current vs New" added to the canvas (real
  screenshots of the running system beside copies of boards 2A, 1B, 3A, 3B, 4F, and a colour board
  theme B vs New). Waiting for the owner to approve the round order and choose the colours.
- 2026-12-03: owner approved the round order and the New colours. **R1 done**: New colours in
  `globals.css`; one-line `FilterBar` with "+ Filter" → value menus with counts (`ValueMenu`),
  "+N more", Clear all; `DateRangeMenu`; `PagingFooter` with rows per page from `GET /options`
  (env `LIST_PAGE_SIZES`, `LIST_DEFAULT_PAGE_SIZE`); API: several ids per filter, defect
  `priority` filter, `runs/facets` and `defects/facets`. Used at Test runs and Defects. Tests:
  shared 160, API unit 664, e2e 398, web 1011. Remaining differences from 1B/1C/2A: the View
  button still says "View options"; Topic stays one value (names can hold commas); the grouped
  Test runs view has no paging footer yet and Group by is still inside View options (both R2);
  Defects is still a table (R3). Next: R2 Test runs (board 2A).
- 2026-12-03: UX/UI audit of the New design delivered (A–J). Owner answer: case type **Boundary**
  becomes a real `CaseType` value (R4, migration; Excel and reports write "Boundary" in the case
  type cell). Not answered, so the recommended values are used unless he objects: grouped Test
  runs are paged by row with the group header repeated at the top of a page (R2); test cases get
  a new **Owner** field, default = creator (R4); **Log time** is recorded per run case and summed
  per run/plan (R5). Waiting for approval of the audit recommendations before R1.5/R2.
- 2026-12-03 (later): owner answered: grouped Test runs paged by run rows with the group header
  repeated ("(cont.)") — R2; new case **Owner** field, default = creator — R4. Log time still open:
  he wants the per-case timer to start automatically when a case is opened, a Pause button
  (meetings, breaks, other work) and the total time of the whole run; goals: the lead sees the
  workload, and the times help plan the next test round. The run page already has a manual
  per-case timer (Start/Pause/Reset, saved as `elapsedSec`; My work sums it per day).
- 2026-12-03: owner approved the audit; pilot starts 2027-01-04. **R1.5 done**: `OptionsDTO.values`
  (case priorities/types/statuses, result statuses, plan statuses, defect statuses/severities/
  priorities) and `OptionsDTO.defectViews` (shared `DEFECT_QUICK_VIEWS`); Test runs and Defects menus
  take their values from there; shared `QuickViews` pills in the filter bar; Defects: All / Open /
  In progress / Resolved / Closed with counts replace the "Open defects only" toggle and the status
  tabs of 3A; the counts summary under result bars is translated. Tests: web 1017, API unit 664,
  options e2e, shared 160. Remaining: with five pills and two chips the bar wraps at 1440 px
  (Clear all and View go to a second line); the header "N open" counts in progress too while the
  Open pill does not (3A shows both); dates like "2 days ago" stay English in Thai (older limit).
- 2026-12-03 (later): Log time decided (R5): the per-case timer starts when a case is opened,
  a Pause button on the run header, auto-pause after 10 idle minutes (server env) with a question
  on return whether to count the time away, totals per run and plan, and "Log time" adds time
  outside any case to a run (kind Setup / Other + note). Proposed, waiting for the owner: time away
  that is counted is kept apart as "waiting"; cases far above their estimate or the usual time are
  flagged for the lead; the numbers are for planning and workload, not individual scoring.
- 2026-12-03: **R2 done** (Test runs, board 2A). API `GET …/runs?group=topic` (group order, paged);
  web: Group by segmented control + Expand/Collapse on the page, one paged list with topic and sub
  topic headers repeated at the top of a page with "(cont.)", header counts/results from the whole
  list, "⋯" row menu (Open run, Open plan, Copy link), path "Topic › Sub topic" in the flat list,
  scenario hidden when equal to the suite name (fixes the doubled name), the View button is named
  "View". Tests: web 1024, API e2e project-runs 14, run-groups unit. Not done yet (queued as R2b):
  CSV export of the filtered list, compact row mode in View, tester avatar in the row.
- 2026-12-03: **R3a done** (Defects console, board 3A): queue (grouped by status, Group by Status/None)
  beside an inspector pane (workflow + next step, fields, expected/actual, evidence, Reassign, Open
  full page); phone opens the full page; the table and its View/columns menu are gone. Web only.
  Differences left: no Sort menu (server order = latest change), no Retest block, pane selection
  not in the URL, status shown twice (header badge and workflow). R3b (Stands "Needs attention" +
  technician queue) is next.
- 2026-12-03: **R3b done** (Stands 4F + Requests tab): "Needs attention" beside the stand board
  (problems first, then open requests; All / Problems / Requests; a problem opens its stand, a
  request opens the Requests tab on it), Requests grouped by state with "Find a stand or unit".
  Web only. Differences left: no bottom sheet on phones (the panel goes under the board and a row
  opens the stand dialog or the Requests tab), the status pill on each request repeats its group,
  the sub line of a row is cut at 460px. Next: R4 Test cases (board 1A).

- 2026-12-03: **Gap round done** (R2b + R3c + R3d): Test runs: tester avatar, Export CSV of the
  whole filtered list (`fetchAllProjectRuns`, `runs-csv.ts`), View → Row height Comfortable /
  Compact (`tmt:runsDensity`). Defects: Sort by Updated / Created / Severity / Priority (shared
  `DEFECT_SORTS`, `options.values.defectSorts`, API `sort`, default now the last change), the picked
  defect in the URL (`open=`), drag handle for the pane width (`PaneResizer`, `usePaneWidth`,
  `tmt:defectsPaneWidth`), "Fixed in …, waiting for retest" on resolved defects, status shown once
  in the pane. Stands: the stand opens as a bottom sheet on phones; request rows under a state
  heading drop the repeated pill. Kept different: Defects title/New defect stay in the page header
  like every list; no result filter on Test runs (board 2A has none).
- 2026-12-09: **R4 done** (Test cases, board 1A + 1C menus): one-line filter bar (search, "Mine"
  pill, "+ Filter" → Status / Priority / Owner / Type / Tag with value counts, several values per
  menu, `GET …/suites/:id/cases/facets`), new **Owner** column and field (default = creator, bulk
  "Assign owner" / "Clear owner"), **Boundary** is a real `CaseType` (migration
  `20261209000000_case_owner_boundary`; Excel import/export write "Boundary"), paging footer,
  filters in the URL. Tests: shared 160+, API unit 678, e2e 400, web 1049, excel 76. Checked in the
  real browser (English and Thai, 1440 px), no console errors. Differences left: no sortable column
  headers (server order = suite order), relative dates ("6 days ago") stay English in Thai (old
  limit), the sections panel stays beside the list (board 1A has no such panel; kept because the
  suite tree is how cases are organised), the table scrolls sideways below ~1400 px when custom
  field columns are shown. Next: R4b (defect statuses Assigned / Ready for Verification), then R4c.
- 2026-12-10: **R4b done** (defect workflow): statuses New → Open → Assigned → In progress → Resolved → Ready for Verification → Closed (+ Reopened, Rejected); a defect reported with an assignee starts Assigned, setting or clearing the assignee moves it between Open and Assigned; Ready for Verification needs the build with the fix (422 `FIXED_IN_BUILD_REQUIRED`; web dialog "Build with the fix"); Closed only from Ready for Verification; the retest queue and notification start at Ready for Verification. Migrations `20261210000000_defect_statuses` (enum) and `20261210000001_defect_statuses_backfill` (old Resolved with a fix build → Ready for Verification). Quick views now All / Open / Assigned / In progress / Resolved / Waiting for retest / Closed. Tests: shared 168, API unit 689, e2e 401, web 1051, database 19, excel 76. Checked in the real browser (English and Thai, 1440 px): no console errors, 7-step line, verification dialog. Difference left: board 3A has four tabs (All / Open / In progress / Resolved); with seven pills the bar wraps to two lines at 1440 px and the 7-step line wraps in the 360–560 px pane (owner chose the extra statuses). Next: R4c (developer role, fixing team).
- 2026-12-11: **R4c done** (developer role, fixing team). Role `developer` (rank 2 like manager; edits, assigns, moves and comments on defects, records no results, edits no plans; managers still have no defect rights). Settings → Fixing teams (lead only): name + team lead (a member who can work on defects), open-defect count, limit `MAX_DEFECT_TEAMS` 30; deleting a team keeps its defects. Choosing a team when reporting or editing a defect assigns the team lead (an explicit assignee wins); the team lead can hand it to a colleague; "Send to team" in the defects inspector. Migrations `20261211000000_developer_role` (enum) and `20261211000001_defect_teams` (table + `defects.fixing_team_id`). Tests: shared 174, API unit 698, e2e 414, web 1062, database 19, excel 76. Built with the existing New components, then checked in the real browser (English and Thai, 1440 px, as lead and as developer; no console errors). No board in the New design covers these screens (the owner chose "build first, compare after"); differences to review: the Fixing teams page is a plain table card and the team/assignee row of the defect form is new. Not done: filter the defect list by team (needs its own facet), who may assign defects (still tester and up). Next: R5 (My work 2B + Team).
- 2026-12-12: **R5a done** (screens of R5). Owner's choice: R5 split into R5a screens and R5b timer. **My work per board 2B**: My topics, Activity card (Day / Week / Month, calendar periods, previous / next / Today, Copy summary; tiles Cases tested, Time spent, NG found; results by release and build; By day; reported defects) and "Waiting for me" as a table grouped by result (NG, Blocked, Untested; folding headers with counts) with a text filter, View options (Priority, Run, Build, Due, From) and a row menu (Open case, Open run, Copy link). API: range `month`, waiting items carry `dueDate` and `from`; no migration. **Team per Team board**: load table with sortable titles and a click on a person filtering the topics (the server filters by person), a link to that person's My work, avatars; Topics card with search (suite, run, person), quick filters Unassigned / Overdue, Person chip, count "N topics · N runs". Tests: shared 174, API unit 699, e2e 415, web 1080, database 19, excel 76. Checked in the real browser (English and Thai, 1440 px, no console errors) against boards MyWork and Team. Differences left: Week and Month are calendar periods (board: rolling 7 / 30 days); the Person picker sits above My topics (board: inside it); no Log time button yet (R5b); Team has no Group by menu (board shows one choice, Topic › Suite) and keeps the Release picker (board: a chip); the group header of Team topics keeps its progress bar under the title (board: at the right). Next: R5b (done, see below).
- 2026-12-12: **R5b done** (timer round of R5). Owner's choices: the timer starts by itself when an untested case is opened (a case that already has a result needs a manual Start); Log time button on My work (Waiting card header) and on the Run page header. Built: per-case auto-start, "Pause all timers" / "Resume timers" on the run header, auto-pause after `TIMER_IDLE_MINUTES` (default 10, 0 = off; the value reaches the web through `GET /options` `timer.idleMinutes`) with a "Welcome back" question on return; counted away time is stored apart as waiting time (`waitingSec`); totals (hands-on, waiting, logged) on the run page, plan page and My work (Time spent tile); Log time dialog (kind Setup / Other from the server, minutes, date, note) with entries listed and removable in the "Time of this run" card. API: migration `20261212000000_time_tracking`, `GET|POST|DELETE …/runs/:runId/time-entries`. Not built (owner declined): flag for cases far above usual time. Tests: shared 186, API unit 712, e2e 427, web 1110, database 19, excel 76. Checked in the real browser (English and Thai, 1440 px, no console errors) against board MyWork. Differences left: Time spent tile shows a split caption (Hands-on / Waiting / Logged) under the figure (board: one figure); Log time also sits on the Run header (board: My work only, owner's choice); extra cards "Time of this run" and "Time of this plan" (not in the board); no Time column in the Test runs list. Next: R6 (Plans 4A, Requirements 4B, Devices 4C, Sessions 4D, Reviews 4E, Lists 4G), then R7 (detail pages).
- 2026-12-12: **R5c done** (Team page polish, web only, all three items approved by the owner after old-vs-new mockups). Release on Team is a chip "Release is v1.0" (no clear button; Team always needs a release); the Topics filter bar has "View options · Group by Topic › Suite" (menu with the single choice, as on the Team board); the topic group header is one line (name, state pill, full result summary) with the progress bar at the right (also used by My work "My topics"); topic state pills are now translated in Thai. Left as is (agreed): Person picker position on My work, Time spent caption split, Run page extras. Tests: web 1115. Checked in the real browser (English and Thai, 1440 px, no console errors) against the Team board. Next: R6 (Plans 4A, Requirements 4B, Devices 4C, Sessions 4D, Reviews 4E, Lists 4G), then R7 (detail pages).
- 2026-12-07: **R6a done** (R6 split in R6a / R6b / R6c). Owner's choices after old-vs-new mockups: Releases 1A (rows grouped Active / Planned / Completed, a click folds the builds open, active open by default), Defects quick views 2A (All / Open / In progress / To verify / Closed; single statuses through + Filter › Status), Test cases Sections panel 3B (foldable with a "Sections" button, remembered per browser), fixing team item 4 proposed (one Assign… button with Fixing team + Assignee, Fixing team filter) and waiting for his yes. Built: Test plans per board 4A (grouped by release with dates, View options Group by Release | None, plan count inside the search, "N in progress" beside the title, row menu Open / Export Excel / Print / Duplicate / Delete; Release moved into + Filter), Releases per 1A, Shared steps and Case sets per board 4G (search with count, two-line rows, row menu; Case sets grouped by suite), Test cases sortable column titles (server `sort`/`dir`, `values.caseSorts`), Sections fold (3B), five Defects quick views, Thai relative dates, one-line defect step line. Tests: shared 186, API unit 713, e2e 427, web 1138, database 19, excel 76. Checked in the real browser (English and Thai, 1440 px, no console errors). Differences left: Test plans has "+ Filter" (Release) next to the pills and the project name under the title (board: neither); the panel fold is remembered per browser, not per account; Updated column of Test cases wraps the Thai relative time onto 2–3 lines. Next: R6b (Devices 4C, Sessions 4D), R6c (Requirements 4B, Reviews 4E), then R7.
- 2026-12-07: **R6b done**. Devices per board 4C: title with "N in use · N in repair", underline tabs Lab devices / Library / QR stickers (the stickers page sits under the same header), one-line filter bar (search, pills Available and Held by me, + Filter › Kind / Status / Holder with counts, device count and View options · Group by Kind | Status | None), sortable Device / Status / Holder, a header row per group that folds, a Take button on free devices and a row menu (Take, Return, Send to repair / Back from repair, Edit, Delete) in place of the Actions column; all devices are loaded once and filtered in the browser. Exploratory sessions per board 4D: search with the count inside, Everyone | Mine, View options Group by Status | Release | None (default Status, replaces the old status pills), columns Session (key + title) / Tester / Release · build / Time (sortable) / Notes / Defects / Started and a row menu (Open, Start / Complete / Resume session, Delete). New shared parts: `UnderlineTabs`, `GroupHeaderRow` (Plans uses it too), `useFoldedGroups`; `GET /options` now also lists `values.deviceKinds`, `deviceStatuses`, `sessionStatuses`. Also fixed: the "Open" word of the row menus read "เปิดอยู่" (the defect status) in Thai — a text can now carry a context (`Open|menu`); session times read in Thai (`15 ชม. 14 นาที`, "กรอบเวลา 30 นาที"); "Held by me" in Thai. Tests: shared 186, API unit 713, e2e 427, web 1176. Checked in the real browser in English and Thai (1440 px, no console errors). Differences left: the page header keeps the project name under the title (board: none, same as Test plans, waiting for the owner's choice in A17); the pills show counts (Defects pills do too); Sessions has no Status filter any more (grouping and folding replace it); the Devices row second line also holds the kind when not grouped by kind.
- 2026-12-07: **Fixing team members** (owner chose the version with team members after a mockup). Teams have members (`defect_team_members`, migration `20261213000000_defect_team_members`; Settings › Fixing teams: lead + members, the lead is always a member); the Defects inspector has one "Assign…" button (Fixing team, then Assignee: team people first with the lead on top, "Others in the project", Unassigned; viewers and managers never listed) instead of Send to team + Reassign; the defect form uses the same assignee list; the Defects list has a Fixing team filter with counts and "No team" (`?team=none,3`, `fixingTeamId`, `facets.team`). Also: short one-line relative times everywhere ("11 ชม. ที่แล้ว", `lib/relative-time.ts`); sortable column titles of the Team table keep the letter case of the others. A16 screenshots redone (`A16b-*`), differences listed in `PENDING.md`. Tests: shared 188, API unit 715, e2e 431, web 1195, database 19, excel 76. Waiting for the owner: Test plans A/B (+ Filter and project name), R6b differences 1–3 (recommended 1A, 2A, 3A), and a new question on the date format in Thai pages (A18). Next: R6c (Requirements 4B, Case reviews 4E), then R7.
