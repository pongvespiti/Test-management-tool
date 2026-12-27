# Test runs review: roles, workflow, scale (notes, in progress)

Part "ROLES, WORKFLOW, SCALE". Read only. Source read so far: runs-list page, run page, API runs.controller/service/groups/facets/list.
Leads to prove: no Release / overdue / unfinished / no-tester filter in the list; "Status" = plan status; no list action on runs; run breadcrumb goes to Test plans, not to the list; grouped list sorts all runs in the API memory; recording a result does not refresh Topics/My work cache.

## Raw numbers (API alone, 5 warm calls, median; port 4410; KB = JSON before gzip / gzip)

| Call (LARGE unless said) | ms | KB |
| --- | --- | --- |
| runs list grouped 25 | 214 | 32.5 / 3.5 |
| runs list flat 25 | 21 | 33.9 / 4.0 |
| runs list grouped 100 / 500 | 194 / 280 | 132 / 666 |
| runs/groups | 35 | 12.2 |
| runs/facets | 98 | 2.4 |
| plans | 174 | 2,014 / 119 |
| topics (Team, one release) | 49 | 269 |
| dashboard | 153 | 393 |
| my-work | 66 | |
| big run: run / cases / one case | 13 / 65 / 16 | 1.2 / 3,177 / 12.3 (gzip 70.5) |
| big run report | 91 | 3,029 / 65 |
| MID groups / facets | 11 / 19 | |

Browser: LARGE list = 13 API calls, 2,107 KB raw, 145 KB on the wire (web gzips), first row 1.2 s; inside the page the list call took 559 ms and plans 528 ms (all at once). MID first row 0.68 s, 273 KB raw. Report of the big run: 9,391 nodes, 95,861 px high.

Checked after the first pass (LARGE, SQL agrees):
- 1.1.7 = 641 runs, 80 overdue, 22 open runs without tester; 1.1.8 = 551, 49 overdue, 77. Team, Schedule and SQL agree on the overdue numbers. Two active releases: Team, My topics, Dashboard all open on 1.1.8 only.
- List "Status: In progress" = 1,192 runs, of which 529 (44 %) are fully tested and 354 (30 %) not started (it is the PLAN status).
- demo.tester: list "Tester: Me" 787 runs, of these 163 still have untested cases and 27 are overdue. My work "Waiting" counts 2,394 cases but lists 100, and all 100 are NG; no untested case is shown.
- Dashboard "Due soon & overdue": 10 of 77 (1.1.8), 10 of 161 (1.1.7), no link to the rest.
- 214 ms of the grouped list is almost all `localeCompare(..., options)` in run-groups.ts:27: 207 ms for 3,000 rows, 3.3 ms with one shared Intl.Collator.
- Stubbing /plans (2 MB) did not change the first row (1.21 s both, 5 loads): waste, not a felt delay here.

Proved with my own temporary run in MID (deleted again):
- Edit test run accepts a developer or a viewer as tester (200) and tells them "given to you"; Team refuses the same person (422). A tester may hand any run to anyone through Edit, but gets 403 on Team's assign. A manager may assign on Team but gets 403 on Edit and sees no assign button on the run page.
- "Assign to" on 18 cases: no notification at all; My work shows them, the list's "Tester: Me" does not.
- Re-run from the run page has no Build field and silently keeps the old build and drops the due date; the plan page's re-run form has the Build field.
- Edit then Back 2.5 s after the list loaded: the list still shows the old scenario.
- Date preset "This release (1.1.8)" returns 994 runs: 525 of 1.1.8 and 469 of 1.1.7; 26 runs of 1.1.8 are missing.
- "Collapse all" on LARGE leaves ONE row (header says 56 sub topics).
- Run page: 3,383 px of blank page below the panes on the big run at 1440, 5,347 at 1280, 629 on the small demo run. Cause: hidden file input, position absolute, pane not `relative`; adding `relative` in the browser gives 1,121 px.
