# Release summary (Reports): options A and B (drafts, the owner chooses)

Date 2026-12-28, repaired the same day after two reviews (section 12). Pictures `release-summary-*.png` in this folder, sources `src/pages/release-summary*.cjs` and `src/pages/release-summary/`. Data is made up.

Evidence: the owner's messages (rows A20 and A26 of `PENDING.md`), the present page and its API in the source. **No users were interviewed.** How often a job is done is an assumption of ours, marked (a). Clicks are counted by hand from the pictures.

**We recommend A. The choice is the owner's; no code before he answers.**

## 1. Jobs on this page

| #   | Who           | Job                                                                        | How often (a)               | Must see                                         |
| --- | ------------- | -------------------------------------------------------------------------- | --------------------------- | ------------------------------------------------ |
| J1  | Lead          | Can we release? If not, how much is missing?                               | daily in the last two weeks | verdict, each criterion with its gap             |
| J2  | Lead          | Get the blockers moving                                                    | daily in the last two weeks | the blocking defects by name, who has them, work |
| J3  | Lead          | Check which topic holds the release back                                   | weekly                      | tested, pass, NG and defects per topic           |
| J4  | Manager       | Decide release, release with conditions or wait, and sign                  | once or twice per release   | everything on one page, room to sign             |
| J5  | Manager       | Is it getting better from build to build?                                  | weekly, in a meeting        | pass rate and open defects per build             |
| J6  | Lead, manager | Say how many defects each build had, by severity, and where they come from | per build                   | counts per build, per sub topic                  |
| J7  | Developer     | Which of my defects block the release?                                     | weekly                      | list with assignee                               |
| J8  | Tester        | What is left before the limit?                                             | weekly                      | cases left per sub topic                         |
| J9  | Lead          | Take the figures into another report                                       | per release                 | Excel, A4                                        |

J1, J2 and J4 end in an action or a decision. J3, J5, J6 are reading.

## 2. Three ideas

Sketch: `release-summary-sketch-ideas-th-1440.png`.

- **A, decision first.** Verdict, the four criteria as gauges with a mark at the limit, what to do first, then what still blocks, trend, results.
- **B, report.** The four criteria are the headline figures, then a row per build with three small charts, the sources of defects, results.
- **M, topic by criterion matrix.** Each topic gets its own verdict. Not drawn further: the criteria are set for the release, not for a topic, so 12 topics would be red while the release is allowed two major defects. Its useful part, the pass rate and defects per topic, is in the results table of both A and B.

### Compared

Release 1.1.8 of the sample data. "Today" is the page in the app.

| Question                                          | Today                             | A                              | B                                     |
| ------------------------------------------------- | --------------------------------- | ------------------------------ | ------------------------------------- |
| Ready or not                                      | 0 clicks                          | 0                              | 0                                     |
| What is missing per criterion ("test 931 more")   | not shown, work it out            | 0                              | 0                                     |
| What to do first                                  | not shown                         | **0**                          | not shown                             |
| Names of blocking defects with assignee and age   | not on the page, no link          | **0 clicks, scroll**           | 1, another page                       |
| Open the defect that waits for a retest           | Defects page and filter           | **1**                          | 2                                     |
| Untested cases per sub topic, most left first     | not shown                         | **0 clicks, scroll**           | 1 per topic, or Expand all            |
| New defects per build by severity                 | 0 clicks, scroll                  | 1 (Table)                      | **0 clicks**                          |
| Build trend visible without scrolling, 1440x900   | not measured                      | no                             | **yes**                               |
| Four criteria visible without scrolling, 1280x720 | not measured                      | yes                            | yes                                   |
| First screen at 1440x900 ends at                  | not measured                      | heading of blocking defects    | the last build row                    |
| Defects per sub topic, ranked                     | 0 clicks, scroll (suite, section) | 3 (Expand all, then sort)      | **0 clicks**, closed and open as bars |
| Page height in Thai at 1440, one topic open       |                                   | 2,640 px                       | **1,830 px**                          |
| Same page printed (A4)                            | a print of the screen             | 1 page to sign, 1 page results | 1 page of charts, 1 results + sign    |
| Lost against the other                            |                                   | severity per build is 1 click  | steps, blocker names, cases left      |

Both have the same toolbar, filters, results table, Excel and data. The quality and the states drawn are the same.

### Recommendation: A

1. We take "can we release, and if not, what now?" (J1, J2) as the main question of this page. That is our assumption: the owner said that he does not like the present page, not which job comes first. A answers both parts, B stops at the figures.
2. The two jobs of the last weeks before a release (J2, J4) take 0 or 1 click in A. In B they lead to another page.
3. What B does better is reading per build. A has the same facts one click away (Table), and they are asked per build, not daily.
4. The signed sheet of A fits the decision on **one** page.

Choose **B** if the page is mainly shown in meetings or pasted into slides: figures are larger, trends are seen first and the page is shorter.

**No hybrid C.** A already holds the facts of B, but the severity per build and the ranked sources need 1 to 3 clicks. Adding B's charts to the top of A pushes the blocking defects off the first screen, which is A's only reason to exist.

## 3. Critique of A

### Nielsen's heuristics

| Heuristic          | Finding                                                                                    | Done about it                                                                                  |
| ------------------ | ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| 1 Status           | Figures are a snapshot                                                                     | "Figures of 28 Dec 10:20" beside Print, on the sheet, and a note when results are newer        |
| 2 Real words       | "Gate" means little to a tester                                                            | "Criteria", met / not met, "test 931 more"                                                     |
| 3 Control          | A filter could be mistaken for the verdict                                                 | Filter line is under the verdict and says that the verdict covers the whole release; Clear all |
| 4 Consistency      | Count criteria and percent criteria differ                                                 | Same row and same black mark; squares for a count, bar for a percentage                        |
| 5 Error prevention | Today, ticking open states under "Not counted", or one good build, can turn the gate green | The verdict ignores both filters; only rejected defects are left out                           |
| 6 Recognition      | Colour alone                                                                               | Icon and word in every verdict                                                                 |
| 7 Efficiency       | Lead comes daily                                                                           | Steps link to the filtered list; filters live in the URL and can be saved as a bookmark        |
| 8 Minimalism       | Today three of four key figures repeat the gate                                            | Every figure of the criteria is shown once                                                     |
| 9 Recovery         | Loading fails                                                                              | Last figures stay, faded, with their time; Print and Excel off, Retry                          |
| 10 Help            | How is pass rate counted?                                                                  | "Counts 27 OK w/ cond. as passed" in the row, rest under the (i) of the page                   |

Weak points that stay: A is long (2,640 px for 1.1.8), there can be up to seven steps (at 1280x720 the first four are visible), and the blocking defects and the trend need a scroll.

### Size

| Runs in a release | What changes                                                                                                                                                                                                            |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 50                | As drawn. With one build the line becomes one point; the chart stays because the limit still says something.                                                                                                            |
| 300               | As drawn. Lists stop at 6 rows with "See n more", except the blocking defects, which are all named. Over 30 of them: the page shows the critical ones and 20 more, with a link.                                         |
| 3,000             | The server adds up, the page never gets runs or cases. Rows of the results table are topics; sub topics load when opened. Over 8 builds: charts show the last 8, the table all. Over 20 open defects: bar, not squares. |

## 4. Layout, from top to bottom (A)

1. Tabs of Reports (11, unchanged), release picker, time of the figures, Print / PDF, Excel.
2. **Verdict**: icon, words, "n of 4 criteria met", what it is stuck on; beside it the latest build with how much of it is tested, target date, Set criteria (lead).
3. **Four criteria**: state, limit, gauge, value, gap, why, link.
4. **Do first**: the steps, in the same card.
5. **Filter line**: Build, Plan. It changes only what is below. It also says how many rejected defects are not counted.
6. **Open critical and major defects** (all of them) beside **untested and blocked cases** by sub topic (6 rows, most left first).
7. **Trend per build**: pass rate and open defects as two charts, or the table.
8. **Results by topic**, sub topic, section.

B: verdict in one line with the latest build, the four criteria as tiles, filter line, "Per build" (chart rows or table) beside "Where defects come from", results by topic.

## 5. Rules

### Verdict

| Case                                      | Words                              | Colour  |
| ----------------------------------------- | ---------------------------------- | ------- |
| One or more criteria fail                 | Not ready to release               | red     |
| All four met                              | All criteria met                   | green   |
| All four met and the release is completed | the same, plus "Released"          | green   |
| No case to count                          | No verdict yet, link to Test plans | neutral |

- TMT never says "release it": people decide, on the sheet.
- Rejected defects do not count. A defect without a build or without a case does count for the criteria.
- Percentages are rounded down, so 94.7% never shows as 95%.
- **Gap of a count**: open minus allowed. **Tested**: cases still needed for the limit. **Pass rate**: how many of the NG and blocked cases must pass; the result is worked out for the cases judged so far.
- A limit that is just reached says so: "At the limit, one more fails it".
- **Pace**: (cases needed) / (cases tested in the last 7 days / 7). Shown only when it is 7 days or more away and at least one case was tested; otherwise the line is left out.
- When the cases left are in completed plans, the row says so. Somebody must reopen a plan before those can be tested.

### Which result counts (owner question 1, recommended; blocks coding)

The same rule for the gate, the topic table, Excel and A4:

1. Every case of every run of the release counts once, with its **latest** result.
2. A retest recorded on a defect is a result of the run case the defect links to. OK turns that NG into passed; NG leaves it. Only an OK retest does this: a defect that is rejected, or closed without a retest, changes nothing. A case with several defects passes when all of them are retested OK. A reopened defect makes it NG again.
3. A **re-run** (a run made from another run, `test_runs.sourceRunId`) replaces the result of the same library case in its source run. Runs that are not re-runs of each other are different environments and each counts.
4. The old NG stays in its run and in the case history. The row says "n NG retested OK count as passed".
5. Figures **per build** show what was recorded on that build, and say so. Their tested counts add up to the release; their pass rates do not. With one build chosen, everything below the verdict is as recorded on that build.

In the sample data this turns 7 (1.1.8), 34 (1.1.7) and 18 (1.1.6) NG into passed; 1.1.8 reads 90% instead of 89%. The verdicts stay 0, 2 and 4 of 4. The pictures apply point 2 only (the sample re-runs share no case ids), and take a closed defect as retested OK. The Test runs and run pages count inside one run and need no change; the run page's own retest is already "latest result".

### Latest build

Beside the verdict and on A4: "Latest build x: a/b tested, p% passed", with a warning when not all of it is tested or it is under the pass limit. It informs; it does not change the verdict. With no run on the newest build: "no result yet".

### Numbers per build

- **New** = found in the build. **Closed in it** = closed with this build as the fix build, whatever build it was found in.
- **Open so far** and **Closed so far (%)** run over the whole release up to that build, so the columns say "so far".
- With one build chosen, the head of the card says something else on purpose: "13 found in this build, 2 of them closed by now · 1 without a build not included". The row keeps the numbers of the release up to that build, and there is no total row.

### Do first

Only for criteria that fail, worst first. Every open defect of a failing criterion is named by one step; up to two numbers are shown, then "+n".

1. Critical defects, in any state.
2. Major defects.
3. Inside each severity: ready for verification (retest), without assignee (find someone), resolved without a build (set the build), then those being fixed (follow up, with names).
4. Runs without a tester, with the number overdue in the same step. Lead and manager read "Assign n runs"; others "See n runs without tester". With every run taken: follow up overdue runs.
5. NG and blocked cases to retest, with how many must pass.

All met: print the sheet to sign, see the defects still open. A completed release shows "Released" and a plain print button instead of steps.

### What happens

| Trigger                            | Rule and feedback                                                                                                                                                                                           |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Choose a release                   | URL `release`; build and plan filters are cleared. Old figures stay, faded, until the new ones arrive (skeleton only the first time).                                                                       |
| Opening without a release          | The running release with the nearest target date. Today `pickRelease` takes the first running one in the list, which may be the later one.                                                                  |
| A step or a "See" link             | Opens Defects or Test runs filtered to exactly those rows. The count there must equal the count here. No link when there is nothing to see.                                                                 |
| "Assign 18 runs"                   | Lead and manager: Team, view "no tester". Others see "See 18 runs": Test runs with the same filter.                                                                                                         |
| Build, Plan                        | Tick list, applied when it closes, kept in the URL. Values that would show nothing are off with a 0. Active filter is a blue chip with a cross; Clear all.                                                  |
| Chart / Table                      | Changes at once, remembered per person in the browser.                                                                                                                                                      |
| Row of a topic                     | Opens its sub topics, then sections. Expand all / Collapse all. Sort: topic, pass rate, untested, open defects.                                                                                             |
| Number in the results table        | Opens Test runs or Defects with topic, sub topic and state as the filter.                                                                                                                                   |
| Hover or focus on a point or bar   | Tooltip with build, date, tested, pass rate, found, closed, still open. The numbers are also printed on the chart.                                                                                          |
| Print / PDF                        | Print view of the sheet, two pages; the browser dialog opens when the fonts are ready. Always the whole release. If results are newer: "Reload first" or "Print these figures".                             |
| Excel                              | Button shows it is working; file named after the release. On failure a message with Retry, the page stays.                                                                                                  |
| Set criteria (lead)                | Settings, General, criteria card, as today. Back returns to the same release.                                                                                                                               |
| New results while the page is open | A small check with the notification poll. Banner "4 new results, 1 defect changed since 10:20", Reload. Figures never change under the reader.                                                              |
| Criteria changed by another lead   | Same banner. The sheet prints the limits that were used.                                                                                                                                                    |
| Keys                               | Tab in reading order; Enter and Space open; arrows in the release picker and the Chart / Table switch; Left and Right close and open a topic row; Esc closes a menu and gives focus back. No new shortcuts. |
| Screen reader                      | The gauge reads "8, at most 2, not met". Charts have the table as their text form.                                                                                                                          |

### States

Picture `release-summary-states-other-th-1440.png`.

| State                     | What is shown                                                                                                |
| ------------------------- | ------------------------------------------------------------------------------------------------------------ |
| First load                | Skeleton with the shape of the page                                                                          |
| Load again                | Old figures, faded                                                                                           |
| No release                | Text and "Create a release" (lead and manager; others see only the text)                                     |
| Release without cases     | "No verdict yet"; defects of the release are still listed                                                    |
| Filter leaves nothing     | "Nothing for this filter" inside the card, with Clear all. Verdict stays                                     |
| No open critical or major | The card lists the minor and trivial ones, titled "do not block"                                             |
| All cases tested          | The cases card lists NG and blocked cases by sub topic                                                       |
| Load failed               | Banner with Retry, last figures faded with their time, Print and Excel off                                   |
| Release deleted           | Message, then the default release                                                                            |
| No permission             | Every project role may read and export (`viewReports`, `export`). Set criteria: lead only, hidden for others |

### Phone (390)

Same order in one column. Tables become cards, B's chart rows stack, steps are full width. Print stays available.

### Charts

One axis per chart, the limit as a dashed line with its name. The pass rate axis starts at 80 (or the ten below the lowest value) and says so; bars always start at 0. Severity uses the four colours of the app with numbers on or beside each part, because yellow and grey are weak on white. Checked with the palette script: line blue and red pass; the severity set passes only with visible labels, which are there.

## 6. The A4 sheet

`release-summary-a-a4*.png`, `release-summary-b-a4*.png`.

- **A**: page 1 verdict, latest build, criteria, open defects, per build table, decision (release, release with conditions, do not release, reason), three empty signature boxes. Page 2 results by topic and sub topic. Drawn for 1.1.8 (29 open, 10 blocking): page 1 holds it.
- Defects on page 1: all by name up to 12; with more, only critical and major, up to 12, and a count of the rest. Blocking ones beyond 12 go to the top of page 2 (not drawn).
- A release that fails a criterion prints "(n criteria not met)" beside the box "Release".
- **B**: page 1 figures and charts, page 2 results and signature boxes, no decision box.
- The boxes are for a pen. The note says that this is not a controlled document and that results are signed in the test plans.
- More than about 42 topic rows: page 2 continues with repeated heads, page numbers count up.

## 7. Where today's information went

| Today                                                     | A                                                                                                                                     | B                              |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| Quality gate panel                                        | Verdict and criteria                                                                                                                  | Verdict line and tiles         |
| Figure "Test progress" with OK, NG, blocked               | Tested row; counts in the head of the results table                                                                                   | the same                       |
| Figure "Open Critical / Major"                            | Two criteria                                                                                                                          | Two tiles                      |
| Figure "Defects found", in n builds, not counted          | Head of "Trend per build"; the rejected count in the filter line                                                                      | Head of "Per build"; the same  |
| Figure "Closure rate"                                     | Head of "Trend per build", per build in the table                                                                                     | the same                       |
| Chart: new defects by severity and still open             | Open defects as a chart; by severity under **Table**                                                                                  | Chart row per build            |
| Where defects come from                                   | Column "Defects open / all" in the results table                                                                                      | Own card and the same column   |
| Not linked, without a build                               | Foot of the results table; head of the trend                                                                                          | Card head; head of "Per build" |
| Per build table                                           | Trend, **Table**                                                                                                                      | Per build, **Table**           |
| Builds filter                                             | Filter line, plus Plan                                                                                                                | the same                       |
| "Not counted" tick list (leave states out of the figures) | **Removed.** Only rejected defects are left out, and the filter line says how many. Leaving out open states could turn the gate green | the same                       |
| Print, Excel, Set in Settings                             | Same place; "Set criteria"                                                                                                            | the same                       |

New: gap per criterion, results by topic / sub topic / section, plan filter, time of the figures, sheet to sign. Only in A: steps, blocking defects by name, cases left by sub topic.

## 8. API and database

The page itself needs no new table. The counting rule needs the stored retest results of `defect.md` section 11 (`defect_fix_rounds`), which is a migration. Changes to `GET /projects/:id/reports/release-summary` and its DTO in `packages/shared`:

| Need                                                                                                                     | For  |
| ------------------------------------------------------------------------------------------------------------------------ | ---- |
| **Gate always over the whole release**, leaving out only rejected defects. Today it follows the chosen builds and states | both |
| Latest result per run case as in section 5 (retest of a defect, re-run), and the number of NG cleared that way           | both |
| Each criterion with its gap and reasons, worked out in `packages/shared`; limit from the settings, never in the web      | both |
| Third gate state "no verdict" when there is no case                                                                      | both |
| Target date and state of the release, cases tested in the last 7 days, `generatedAt`                                     | both |
| `plans` filter                                                                                                           | both |
| Results and defects per topic, sub topic, section (today: only defects, by suite and top section)                        | both |
| Tested, total and pass rate per build as recorded on it (today: latest result per library case); latest build            | both |
| Row "without a build" in the per build table                                                                             | both |
| Small "anything newer than" answer                                                                                       | both |
| Excel: new sheets for criteria with gaps, results, open defects                                                          | both |
| All open critical and major defects with number, title, state, assignee, days open                                       | A    |
| Untested and blocked per sub topic; NG when all is tested                                                                | A    |
| Runs without a tester and overdue runs of the release                                                                    | A    |

Defects and Test runs must accept these links as filters (release, severity, state, assignee, topic, sub topic, build). Missing ones are part of step 4.

Shared drawing data: `D.summaryPage` counts rejected defects in the numbers per build but not in the closure rate, and follows dates instead of builds for "still open". These pages count again with the app's rule in `src/pages/release-summary/figures.cjs`, which stops when totals disagree. If another screen shows defects per build from it, compare the numbers first.

## 9. Build steps, in order

| Step | What                                                                    | A   | B   |
| ---- | ----------------------------------------------------------------------- | --- | --- |
| 1    | Counting rule, gaps and gate in `packages/shared`, with tests           | L   | L   |
| 2    | API: DTO, queries, plan filter, tests with PostgreSQL                   | L   | M   |
| 3    | Page: verdict, criteria, filter line, all states                        | M   | M   |
| 4    | Page: lists with links (A) or chart rows and sources (B), results table | L   | M   |
| 5    | A4 sheet                                                                | M   | M   |
| 6    | Excel sheets                                                            | S   | S   |
| 7    | Help text, Thai words, manual, comparison with the picture              | S   | S   |

S, M, L compare the steps with each other. A is about one step larger than B. Steps 1 to 3 can go live alone.

## 10. Questions for the owner

1. **A or B?** Recommendation: A. Choose B if the page is mainly for meetings and slides.
2. **Keep the release decision in TMT as well** (who, when, conditions, frozen figures)? Recommendation: first print and sign by pen, add it after the pilot if it is missed. This one would need a migration.
3. **Does the sheet need a document number or your form?** Recommendation: no; it is a working paper and the test plans stay the controlled documents.

Before these: **which result counts** (section 5). Recommendation: the latest one; the old NG stays in history.

Decided here, tell us if you disagree: the "Not counted" tick list is gone (only rejected defects are left out, and the page says so), and the build filter no longer changes the verdict.

## 11. Pictures

For both `a` and `b`, `release-summary-<a|b>-…`:

- `notready-th-1440`, `notready-en-1440`, `notready-th-1280`, `notready-th-390`: release 1.1.8, 0 of 4
- `nearly-th-1440`: release 1.1.7, 2 of 4
- `met-th-1440`: all met, not released yet. An example state: the sample release 1.1.6 drawn as if still running, and the picture says so
- `ready-th-1440`: release 1.1.6, completed
- `viewer-th-1440`: what a read-only role gets
- `filtered-th-1440`: one build chosen, table instead of charts
- `a4-th-900` (all met), `a4nearly-th-900` (1.1.7), `a4notready-th-900` (1.1.8)

And `release-summary-sketch-ideas-th-1440.png`, `release-summary-states-other-th-1440.png`.

## 12. Reviews of 2026-12-28

Repaired: one counting rule; latest build beside the verdict and on A4; steps ordered by severity with nothing left out; "Ready for verification" no longer called fixed; all blocking defects named; A4 of 1.1.8 drawn; "(n criteria not met)" beside "Release"; "all met, not released" and a read-only view drawn; assign wording by role; note on the defect without a build; "Not counted" is now a sentence, not a control; white text on orange replaced by dark; open and closed per source also written as numbers; 40 px controls on phones (measured, none below). The layout of A changed for the longer list of steps: they moved below the criteria, so that the four criteria stay visible at 1280x720.

Partly followed: "the other blocking defects on page 2 of the A4" is written as a rule, not drawn, because no sample release has more than 12.

A against B after the repairs: A is now clearly the longer page. B's one advantage from the review (the trend, which shows how little the latest build is tested) is covered by the latest-build line.
