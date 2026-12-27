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
