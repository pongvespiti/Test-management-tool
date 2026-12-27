# Test runs review: ROLES, WORKFLOW, SCALE

> Review only. No application file was changed; every suggestion waits for the owner. Pictures: `img/role-*.png`.
> Layout of the list and of the run page is in `list.md` and `run-page.md`; where a finding overlaps I say so.

Measured on the review copy (commit ebcbe6f), 2026-12-27/28, mostly in LARGE (about 3,000 runs, 59 plans, releases 1.1.7 and 1.1.8 both active) and MID (300 runs). Parallel agents added a few rows, so totals move by 1 to 3. [V] = measured in the running app, the API or SQL. [C] = read in the source only. My own temporary runs were deleted again; their activity log lines stay.
Paths: web = `apps/web/src/features/`, api = `apps/api/src/modules/`.

## 1. Verdict for this part

**Pass, but should be improved (ผ่านแต่ควรปรับปรุง). Critical 0, Major 8, Minor 9.**

- **Speed is not the problem.** 3,000 runs and 400 cases work.
- **The problem is that four screens describe the same run in different ways.** Test runs, Test plans, My work and Team each answer part of "what must I do now", and no screen passes its filter on to the next one.
- **Two findings can put wrong data into the system** (M4 tester without rights, M5 re-run on the old build). I would fix these first; both are small.

Why no Critical: each role can finish its main task somewhere. Lead and manager have Team, tester has My topics, viewer has Dashboard and Reports.

## 2. A day per role

| Role          | Question                            | Test runs list                                                                | Where it can be answered                                             | Cost                                                                    |
| ------------- | ----------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------- | ----------------------------------------------------------------------- |
| Tester        | My runs                             | 3 clicks (Filter, Tester, Me): 787 rows, all releases, finished ones included | My work, My topics                                                   | one release at a time                                                   |
| Tester        | My runs that still need work        | No                                                                            | My topics: 157 rows in 1.1.7, 101 of them done; no "not done" filter | scroll                                                                  |
| Tester        | My late runs (27)                   | No                                                                            | Bell (one line per run), or red dates in My topics                   | 5 in 1.1.8, 22 in 1.1.7, seen separately                                |
| Lead          | Late runs (80 + 49)                 | No                                                                            | Team, "Overdue", one release at a time; Reports, Schedule            | on Team: 1 click for 1.1.8, 3 for 1.1.7                                 |
| Lead          | No tester (22 + 77 open)            | No                                                                            | Team, "Unassigned"                                                   | same; late AND without tester cannot be asked together (Team review M8) |
| Lead          | Give a run away                     | Open run, Edit                                                                | Team button, or Edit                                                 | two ways, two rules (M4)                                                |
| Manager       | Give a run away                     | No, not on the run page either                                                | only Team                                                            | find the run a second time                                              |
| Lead, Manager | 1.1.7 and 1.1.8 side by side        | No release column, group or filter                                            | nowhere: Dashboard, Team and My topics take one release              | M2                                                                      |
| Developer     | Defect to the failing case and back | not needed                                                                    | Defect page, "Open this case in the run"                             | **1 click, opens the right case, Back returns. Good** [V]               |
| Viewer        | Progress                            | no overview                                                                   | Dashboard, Reports, Release summary                                  | fine for one release                                                    |

## 3. Truth table: the same thing on each screen (LARGE) [V]

|                                               | Test runs                         | Plan page    | My work                                                                                             | Team            | Dashboard                   | Bell            |
| --------------------------------------------- | --------------------------------- | ------------ | --------------------------------------------------------------------------------------------------- | --------------- | --------------------------- | --------------- |
| State of a finished run (RUN-34, 14 of 14 OK) | "In progress" (state of the plan) | none         | "Done"                                                                                              | "Done"          | not shown                   | not shown       |
| "Mine"                                        | run tester only                   | not possible | case assignee, else run tester                                                                      | same as My work | not possible                | run tester only |
| Late                                          | red word, no filter or count      | red word     | red date in My topics; Waiting shows a passed date without any mark (my-work/waiting-table.tsx:200) | filter          | 10 most overdue of 77 / 161 | yes             |
| Suggested judgement                           | no                                | yes          | no                                                                                                  | no              | no                          | no              |
| Default release                               | all                               | the plan's   | 1.1.8 (My topics), all (Waiting)                                                                    | 1.1.8           | 1.1.8                       | all             |
| Who may set the tester                        | nobody                            | tester, lead | nobody                                                                                              | manager, lead   | nobody                      | nobody          |

Overdue counts agree between SQL, Team and Schedule (80 and 49). The numbers are right; the words and the scope differ.

## 4. Keep

- Defect to run to defect: one click, right case and step, Back works [V].
- URL, page and scroll of the list come back after opening a run (scroll 2,255 before and after) [V]. Folds do not (Minor 1).
- Counts of the list, Team, Schedule and SQL agree [V].
- The server enforces roles: tester gets 403 on Team's assign, manager 403 on Edit [V].
- My work and Team always load fresh data when opened, so a result recorded on a run shows there at once [C] (`services/my-work.ts`, `services/topics.ts`).
- The run's case list draws only the visible rows: 1,223 page nodes with 400 cases, 906 with the small demo run [V].
- Saving one result does not load the 3.2 MB case list again (`services/runs.ts`, `useSetResult`) [C].
- Lists are paged on the server, and filter menus have counts.
- Reminders name code, suite, plan number and due date, and go to the right run [V].

## 5. Owner decisions that cost something at this size (not defects)

| Decision                                            | Cost now                                                                                                                                                                                                                            |
| --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| X49: breadcrumb of a run is Test plans > plan > run | Coming from Test runs, the menu marks "Test runs" but the breadcrumb goes to Test plans. Only the browser's Back returns to the filtered list. Suggest: keep the breadcrumb and add "Back to list" when the user came from the list |
| Board 2A: no result filter on Test runs             | 434 runs with NG cannot be opened as a list. Suggest asking again                                                                                                                                                                   |
| R2: pages count runs, headers repeat                | "Collapse all" on LARGE leaves **one** row while the page says "56 sub topics" (`role-collapse-all.png`; `list.md` L3)                                                                                                              |
| 6C: hand out one run at a time                      | 99 open runs without a tester means 99 dialogs. **ASK**, as in the Team review                                                                                                                                                      |

## 6. Major

**M1. One run has two states: "In progress" in Test runs, "Done" in Team and My work (all sizes).** New as a contradiction; the missing filters are also `list.md` L1.

- What: the list shows and filters the state of the **plan** under the name "Status". Team and My work calculate the state of the **run**.
- Measured [V]: "Status: In progress" gives 1,192 runs. **529 (44%) are fully tested, 354 (30%) not started**; only 309 are really in progress.
- Hurts: Lead, Manager, Viewer; a tester who looks for unfinished work.
- Evidence: web runs/run-table-parts.tsx:147, runs/project-runs-page.tsx:248; api topics/topics.compute.ts `stateOf`; `role-same-run-list-vs-team.png`.
- Principle: consistency (H4), match with the real world (H2).
- Do: give RunDTO the same `state` and `overdue` that Team uses, show it as the run's state, rename the present filter "Plan status". Options in section 9.
- Size: medium, web + API. No database change if it is calculated.

**M2. Two active releases cannot be followed together, and "This release" gives a wrong answer (from two overlapping releases).** The Team part is already in the Team review, M3; the list part is new.

- What: the list has no Release column, group or filter. The only shortcut is the date preset "This release (1.1.8)". It names one of the two active releases and filters by date, not by release.
- Measured [V]: the preset returns **994 runs: 525 of 1.1.8 and 469 of 1.1.7**, and leaves out 26 runs of 1.1.8. The true way is to tick 10 plans (1.1.8) or 12 plans (1.1.7).
- Dashboard and Team open on 1.1.8 and do not say that another release is active. 1.1.7 is the one that is "at risk" (4 days left, forecast 2027-01-05 against 2027-01-01).
- Hurts: Lead, Project Manager, Executive.
- Evidence: web runs/release-preset.ts; api dashboard/dashboard.service.ts:38-45 `pickRelease`; `role-preset-release.png`.
- Principle: visibility of status, error prevention.
- Do: a real Release filter with several values (the run already carries `planReleaseId`), "Group by Release", and remove the preset or name it "Dates of 1.1.8". On Dashboard and Team, a line "1.1.7 is also active: 80 late".
- Size: small to medium, web + API.

**M3. A tester with NG results no longer sees what is left to test (from 100 NG cases; earlier with several releases).** New.

- What: "Waiting for me" lists at most 100 cases, NG first. NG cases stay there until a fix arrives, so they push out the untested ones.
- Measured [V]: demo.tester has 123 NG, 184 blocked and 2,087 untested. **All 100 rows are NG; no untested case is shown.** The search box looks only in these 100, so searching for an untested case finds nothing. 163 runs of this tester still have untested cases.
- The other way, My topics, is one release at a time, has no "not done" filter, and makes the page 17,523 px long.
- "Tester: Me" in the list and My work also mean different things. When 18 cases of a run were assigned to one person, My work showed them and the list did not [V].
- Hurts: Tester, every day.
- Evidence: api my-work/my-work.compute.ts:17, my-work.service.ts `assigned`; web my-work/waiting-model.ts; `role-mywork-only-ng.png`.
- Principle: visibility of status; most important work first.
- Do: limit per state (for example 40 each) with "Show all", search on the server, and a link "My unfinished runs" to the list. Put NG that waits for a fix in its own group. Let "Me" in the list also find runs where I hold cases.
- Size: small to medium, web + API.

**M4. Handing out work follows three different rules (all sizes).** New; the first point is a bug.

- Measured with my own run [V]:
  1. Edit test run accepts a **developer or a viewer** as tester, who then gets "given to you". They cannot record results, and the run is no longer "without tester". Team refuses the same person (422).
  2. "Assign" for selected cases **offers** developers and managers; choosing the developer fails with 422.
  3. A tester can give any run to anyone through Edit, but gets 403 on Team's assign.
  4. A manager has the right to assign, but the run page shows him no button and no link to Team. On a late run without a tester he can only read (`role-manager-run-no-assign.png`). He must go to Team, pick the release and find the run again; "RUN-1" as search text matches 191 runs in 1.1.7.
- Hurts: Lead, Manager, and the person who gets work he cannot do.
- Evidence: api execution/runs.service.ts `update` uses `assertActiveUser` (any active user), topics.service.ts `assignRun` uses `assertAssignee`; web plans/form-fields.tsx:114 and runs/dialogs/edit-run-dialog.tsx use `UserSelect` without `roles`; runs/run-cases.ts:173 leaves out only viewers; packages/shared/src/logic/permissions.ts:22, 52.
- Principle: error prevention, consistency.
- Do: one rule on the server for every way (active tester or lead of the project) and the same people in every menu. An "Assign" button on the run page and in the row menu that opens the dialog Team already has. **Ask the owner** if testers may hand runs to others; point 3 may be what he wants.
- Size: small, web + API.

**M5. Two edit forms and two re-run forms for the same run; one keeps the old build without saying so (all sizes).** New.

- What: the run page and the plan page each have their own Edit and Re-run dialog.
- Differences [V]: Re-run on the **run page has no Build field and keeps the old build**; on the plan page it has "Build to re-test". Edit on the run page has no Build and no Report Doc No. The suggested code for the same run is RUN-9_R2 on one and RUN-9_R1 on the other. Neither shows a due date, and the new run has none.
- Effect: a tester who re-tests after a fix starts from the run page, and the result is counted for the old build in the reports per build. Nothing warns him. It can be corrected on the plan page.
- Hurts: Tester; Lead and Executive, who read numbers per build.
- Evidence: web runs/dialogs/rerun-dialog.tsx:52-90, runs/dialogs/edit-run-dialog.tsx, plans/run-forms.tsx; run-cases.ts:166 against plans/plan-utils.ts:51; packages/shared/src/schemas/execution.ts ("omitted = the source run's build"); `role-rerun-two-forms.png`.
- Principle: consistency, error prevention.
- Do: one shared Edit form and one shared Re-run form (keep the plan page's fields) with a due date. If the build is unchanged, say "Same build as the source run".
- Size: small to medium, web only. Removes about 500 lines.

**M6. Screens do not lead to each other (from about 50 runs).** New for the list.

- Measured [V]: Dashboard, Team, My work, Releases, Reports and Test plans have **0 links to a filtered Test runs list**; only one plan's page has one ("View in Test runs"). In the source, `routes.runs()` takes no filter at all.
- Dead ends: Dashboard "Showing 10 of 77 runs (most overdue first)" (161 for 1.1.7) with no way to the rest. Releases shows "167 runs" per build as plain text, although the list already understands `?build=`.
- The list's row menu has only Open run, Open plan and Copy link. The same run on the plan page has six (also Report, Edit, Duplicate, Re-run, Delete).
- Hurts: Lead, Manager, Viewer.
- Evidence: web lib/routes.ts `runs`, dashboard/topics-card.tsx:188-194, releases/release-builds.tsx:63, runs/run-table-parts.tsx:212, plans/plan-runs-card.tsx.
- Principle: recognition over recall; less navigation work.
- Do: `routes.runs(projectId, filters)`, "Show all 77" on Dashboard, make the build count and the topic rows links. Add Report, and Assign for those who may, to the row menu; keep Delete on the plan page.
- Size: small, web only, after M1 and M2.

**M7. Cases given to a person are not announced (all sizes).** New.

- What: giving a run sends a message; giving **cases** of a run sends nothing.
- Measured [V]: 18 cases assigned to a tester who had no messages before: 0 messages after. My work counted them. "Tester: Me" in the list did not show the run. Overdue reminders go only to the run's tester, so a person who holds cases in someone else's late run is not told either [C].
- Hurts: Tester who shares a run, Lead who believes the person knows.
- Evidence: api execution/run-changes.service.ts:303-336 (no `notifyUsers`), notifications/reminders.service.ts:52.
- Principle: feedback, visibility of status.
- Do: one message per assignment ("18 cases in RUN-9 were given to you"), with a link that opens the run filtered to me; count case holders in the reminder.
- Size: small, API + a text in both languages.

**M8. Empty page below the run work area (all sizes; worse with long cases).** Bug. Same place as the run page part.

- Measured [V]: the panes end near y 1,100, but the page goes on. Blank space below: 629 px on the small demo run, 707 in MID, **3,383 px on the big run at 1440 and 5,347 px at 1280x720**. A mouse wheel outside the panes leads to a fully empty screen (`role-blank-below-run.png`).
- Cause [V]: the hidden file input of the evidence drop zone is `position: absolute` and the scrolling pane is not `relative`, so the input stretches the page. Setting `relative` on the pane in the browser brought the page from 4,456 to 1,121 px.
- Evidence: web runs/run-page.tsx:621, collab/upload-drop-zone.tsx.
- Do: add `relative` to the pane (and to the drawer below 1,200 px, to be checked). Size: very small, web only.

## 7. Minor

1. **Folded groups open again after Back** (rows 30 before, 32 after) [V]; runs/project-runs-page.tsx:101 keeps them in page memory. Keep them for the session.
2. **Old text for up to 15 s:** edit a run and press Back within 15 s of loading the list, and the old scenario is still there [V]. `useUpdateRun` and `useSetResult` do not refresh list, groups and counts (services/runs.ts). After 15 s the list reloads by itself. Add the list to the refresh; one line each.
3. **Grouped list 214 ms, flat 21 ms** [V]. Not the database: sorting 3,000 names with `localeCompare(…, options)` takes 176 to 207 ms and blocks the server for everyone; one shared `Intl.Collator` takes 3.3 ms, about 60 times faster. At 10,000 runs it is 0.7 s (execution/run-groups.ts:27). Very small fix.
4. **Opening the list loads every plan with all its runs:** 2,014 KB of data (120 KB on the wire) only for document number and title in one filter menu; "New test run" uses it too (project-runs-page.tsx:85). It takes 174 ms on the server. Without it the first row came at the same time (1.21 s both, 5 loads), so this is waste and growth, not a delay felt today. Use a light list of number, title, status and release.
5. **Bell: one line per run.** 52 unread on first opening, no grouping by plan or release [V]. Offer "27 of your runs are late" with a link, once M1 exists.
6. **My work for Viewer, Developer and Manager** is a menu item that is always empty and says "Nothing is waiting for you" [V]. For developers show their defects or a link to them; for viewers hide it. Ask the owner; people's roles can change.
7. **Tester filter offers people who can never hold a run** (viewers, developers, managers, all with 0) [V], and has no "No tester".
8. **Run report of 400 cases:** 3,029 KB, 9,391 nodes, 95,861 px (about 106 screens at 900 px), first content 1.2 s, no table of contents or "only NG" view [V]. Correct as a document; heavy to read for an executive.
9. **"Set result" or "Assign" on a few cases** refreshes everything under the run, including the 3.2 MB case list [C] (`qk.runs` in services/runs.ts and services/automation.ts). 65 ms on the server; only worth doing with slow networks.

## 8. Scale and growth

**API and page (medians)** [V]

|                                           | small   | MID 300         | LARGE 3,000               |
| ----------------------------------------- | ------- | --------------- | ------------------------- |
| list, grouped / flat, 25 rows             | 16 ms / |                 | 214 / 21 ms               |
| groups / filter counts                    |         | 11 / 19 ms      | 35 / 98 ms                |
| plans (for the filter menu)               |         | 203 KB          | 174 ms, 2,014 KB          |
| page: requests, data before / on the wire |         | 14, 273 / 36 KB | 13, 2,107 / 145 KB        |
| first run row, new browser                | 1.27 s  | 1.30 s          | 1.21 s (100 rows: 1.42 s) |

| Run page                        | small run | 400 cases                           |
| ------------------------------- | --------- | ----------------------------------- |
| first case visible, new browser | 0.71 s    | 1.48 s                              |
| case list                       |           | 65 ms, 3,177 KB (71 KB on the wire) |

CSV of all runs: 2.1 s, 7 requests. The web server compresses; the numbers "on the wire" are what the user's network carries. First-row times are first visits with an empty browser cache, so they are higher than in `list.md`.

- **What breaks first with more data:** (1) the name sort, (2) `plans`, which grows with runs and not with plans, (3) filter counts: six full reads of all matching runs, one per menu (execution/runs.service.ts `facets`), so every new filter adds one, (4) the length of My work and Team (Team review M7).
- **Hard limits I found:** page size 500 for the CSV, 2,000 cases per bulk action, 100 waiting cases, 10 due runs. Only the last two hurt today.

**What a new filter or column costs in code** [C]

- **One new filter changes about 9 places:** two almost identical shared schemas (schemas/execution.ts `listProjectRunsQuerySchema` and `listRunGroupsQuerySchema`), the database filter (run-list.ts), the counts (run-facets.ts, 2 tables and its DTO), the URL state (use-project-runs-url-state.ts, 3 spots), the menu and the hand-written `filtered` check (project-runs-page.tsx:170), and three copied parameter lists in services/runs.ts. Forgetting the CSV list would export more than the screen shows.
- **One new column changes 5 to 6 places:** column list, header, row, group header (`nameSpans` has fixed names, run-groups-table.tsx:130), CSV, and the second table on the plan page, which has its own row component.
- Recommendation: before adding M1 and M2, make one shared filter schema (list = filters + paging) and one parameter function for list, groups, counts and CSV. Small, no visible change.

## 9. Options for the two structural problems

**A. "What needs action?" (M1, M2, M3, M6)**

|                                                                                                                     | Good                                                                                     | Bad                                                                                                 |
| ------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| A1. Run state and Release as filters, quick views with counts above the list (Mine to do, Late, No tester, With NG) | Same pattern as Defects; can be linked from every screen; new filters stay in "+ Filter" | One more row above the table; state must be calculated on the server                                |
| A2. Default view per role (tester: my open runs; lead: active releases)                                             | No clicks                                                                                | People see different lists under one address; surprising when a link is shared                      |
| A3. Leave the list as an archive and improve Team and My work                                                       | No new things in the list                                                                | Viewer and tester cannot open Team; two releases stay apart; Dashboard still has nowhere to link to |

**Recommended: A1**, with the old list always one click away ("All"). A2 can come later as a remembered quick view. A1 agrees with the order that saved views come after the pilot.

**B. "Who gives work, and where?" (M4, M5, M7)**

|                                                                             | Good                                                                            | Bad                                                             |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| B1. One server rule, one Assign dialog, used by Team, run page and row menu | Same people, same message everywhere; manager can act where he sees the problem | Needs a decision about testers handing out runs                 |
| B2. Assign only on Team; remove Tester from Edit                            | One place                                                                       | More steps for a lead; testers lose something they can do today |
| B3. Only fix the menus                                                      | Smallest                                                                        | Manager still has no button; two rules stay                     |

**Recommended: B1.** Impact on UX: a late run without a tester is solved where it is found (about 4 clicks). Development: small, because the dialog and the API of Team exist.

## 10. Suggested order

1. M8, M5 (build), M4 (points 1 and 2), Minor 3: small fixes, no design needed.
2. Shared filter schema, then M1 and M2 as option A1 (needs a mockup, Thai and English).
3. M6 links, M7 message, M4 Assign button.
4. M3 on My work.

**Questions for the owner:** (a) May a tester give a run to another person? (b) Is a result filter wanted on Test runs after all? (c) Handing out several runs at once (6C)?

**Already planned or decided, not reported as new:** expanded view v7, F2 picture compare, run environment display A27, saved views after the pilot, breadcrumb X49, browser Back not undoing a filter, and the Team page findings M1 to M8 of 2026-12-24.

**Not checked:** real network speed, several people saving at the same time, phones. Schedule was read for its numbers only.
