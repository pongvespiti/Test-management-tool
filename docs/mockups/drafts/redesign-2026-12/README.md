# Redesign 2026-12: shared rules for four screens

Test runs (list and run page), Team, Defect and Release summary are drawn again. **Everything here is a draft**: the owner sees one set of pictures and answers before any code.

**Brief (owner, 2026-12-28):** nobody uses TMT yet, so change it to the best version for the users. "People must relearn", "needs a database change" and "differs from an earlier picture" are no reasons for or against. What counts: use for each role, safety of data, speed of the daily task, clarity.

**Evidence:** the owner's messages in `PENDING.md`, the measured reviews (`docs/superpowers/specs/2026-12-27-test-runs-review/`, `docs/superpowers/specs/2026-12-24-team-page-review.md`) and the source. No users were interviewed. Say so when you argue for a layout, and never invent a participant or a quote.

## 1. How to use it

```bash
node src/check.cjs                                  # the numbers of all pages agree
flock <lock> node src/render.cjs <page>             # all pictures of src/pages/<page>.cjs
flock <lock> node src/render.cjs <page> main-th     # only names that contain "main-th"
```

A page is one file, `src/pages/<page>.cjs`. Add helper files as `src/pages/<page>/*.cjs`. `src/pages/sample.cjs` uses nearly every part; copy from it.

```js
module.exports = {
  name: 'team', // start of the picture name
  tag: 'T', // shown in the top bar with "Draft, not approved"; give each option its own (T-A, T-B)
  words: { handOut: ['แจกงาน', 'Hand out'] }, // words of this page: [Thai, English]
  states: {
    main: (ui, D) => ({ menu: 'team', user: 'lead', body: '…', overlay: '…', css: '…' }),
  },
  shots: [{ state: 'main', lang: 'th', width: 1440, scroll: 0, full: false }], // optional
};
```

- Without `shots`: every state in Thai at 1440, the first one also in English and at 1280. Heights: 900 at 1440, 720 at 1280, 844 at 390.
- `overlay` = dialogs, toasts, a fixed bottom bar. `bare: true, shoot: '.paper'` = no shell, one element (A4).
- Every shot prints: sideways scroll, height, full table rows in the first screen, cut text without a `title`, boxes that spill, loaded fonts (Thai pages 3, English pages 2 or 3). `undefined`, `NaN` or a missing word stops the run. This finds much, not all: **look at every picture**.
- `theme.css`, `parts/`, `data*`, `check.cjs`, `render.cjs` are shared by four people: do not change them. Page styles go into `css`, page words into `words`. Report a missing part instead of making a second one with another look.

### Parts (`ui.…`)

| Group           | Parts                                                                                                                                                                                                                                                                                           |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Language        | `t(key, values)`, `x({ th, en })` for data, `n(number)`, `pct`, `date`, `dateTime`, `minutes`, `icon('LucideName', size)`, `esc`                                                                                                                                                                |
| Page            | `pageHeader({ title, crumbs, badges, subtitle, actions })`, `releasePicker({ scope, open, single, count })`, `tabs`, `paper({ head, body, signs, page, of })`                                                                                                                                   |
| List            | `filterBar({ search, quick, chips, right, sub })`, `search`, `quickViews(views, active)`, `filterChip`, `table(cols, rows)`, `tr(cells)`, `groupName`, `pagingFooter`, `bulkBar`, `empty`; phones: `cards([listCard({ title, meta, state, body, foot })])` beside a table in a `hide-phone` box |
| Controls        | `button(label, { kind, size, icon, after, key, off })`, `iconButton(icon, label)`, `segmented`, `select`, `field`, `check`, `radio`, `kbd`                                                                                                                                                      |
| Runs            | `runState`, `judgement`, `planState`, `due(run)`, `overdueCount`, `noTesterCount`, `releaseChip`                                                                                                                                                                                                |
| Results         | `bar(counts)`, `resultCell(counts)` (bar and words), `resultWords`, `legend`, `testedOf`, `resultPill`, `resultButtons({ value, suggested })`                                                                                                                                                   |
| Defects, people | `defectState`, `severity`, `priority`, `person(id, { sub, nobody })`, `avatar`, `role`                                                                                                                                                                                                          |
| On top          | `anchor(control, layer, position)`, `menu`, `pop`, `tooltip`, `dialog`, `assignDialog` (runs, cases), `assignDefectDialog` (developers, teams), `toast`, `banner`, `bottomBar`                                                                                                                  |
| Drawn content   | `phoneScreen('25.5')` (evidence on the run and the defect page), `code(text)`                                                                                                                                                                                                                   |

Handing out runs on Team, Test runs and the run page is one component, `src/pages/handout/chooser.cjs`. The `assignDialog` of the shared parts is only the foundation sample and must not be built.

Table heads stay under the top bar. When something else is sticky above them, set `--stick` on the table. The parts say how a thing looks, never where it stands: the layout is yours.

### Data (`D`, `src/data.cjs`)

**Never type a total.** Ask the page function; `check.cjs` proves that they agree.

| Call                                                                               | Gives                                                                                                                         |
| ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `D.listPage(scope)`                                                                | runs, `sum`, `tree` (topic > sub topic > runs), counts of the quick views                                                     |
| `D.teamPage(scope)`                                                                | a row per lead and tester, `perRelease`, `nobody`, `tree`                                                                     |
| `D.defectsPage(scope)`                                                             | list, per state, per severity (all and open), quick views                                                                     |
| `D.summaryPage('1.1.8')`                                                           | gate, blockers, builds, tree, sections, defects of one release                                                                |
| `D.heroRun`, `D.hero`                                                              | the run of the run page: 120 cases with titles, open case, unit, environment, time                                            |
| `D.heroDefectAt('assigned')`                                                       | the defect of the defect page in any state but `rejected`; today it is `resolved`. Later ones bring `fixedBuild` and `retest` |
| `D.sum(runs)`, `D.runsIn(scope)`, `D.personOf`, `D.topicOf`, `D.planOf`, `D.runOf` | building blocks                                                                                                               |

`scope` is a list of releases; `null` = no release. Today is 2026-12-28.

|                     |    Runs |            Tested | Overdue | No tester | Open defects | Gate   |
| ------------------- | ------: | ----------------: | ------: | --------: | -----------: | ------ |
| 1.1.8, being tested |     110 |       852 / 1,876 |       9 |        18 |           29 | 0 of 4 |
| 1.1.7, being tested |     120 |     1,811 / 1,912 |       4 |         1 |            6 | 2 of 4 |
| No release          |       6 |           45 / 92 |       1 |         1 |            1 |        |
| **Opening scope**   | **236** | **2,708 / 3,880** |  **14** |    **20** |       **36** |        |
| 1.1.6, completed    |      70 |     1,052 / 1,052 |       0 |         0 |            2 | 4 of 4 |

In the data on purpose: two unfinished, past-due runs in completed plans of 1.1.7 (not overdue; one has no tester and does not count as such), overdue runs without a tester, open runs without a due date, Tester M with no run at all, Tester N with only finished runs, a defect without build and run, tested runs that nobody judged, N/T results.
`heroDefectAt` in another state than `resolved` changes only the defect page; totals elsewhere stay those of today, and its build 1.1.8.31 is in no summary.
Runs without a release have no build, because a build belongs to a release: show "ไม่ระบุ Build".

## 2. Meaning

### Run states

| State       | Thai        | Rule                     | Colour |
| ----------- | ----------- | ------------------------ | ------ |
| Not started | ยังไม่เริ่ม | no case has a result     | grey   |
| In progress | กำลังทดสอบ  | some cases have a result | blue   |
| Done        | เสร็จ       | no case is untested      | green  |

- **Overdue** (เลยกำหนด): due date before today, the run is not done **and its plan is not completed** (owner, 2026-12-28; one rule on every page and in reminders). Say it in words, "เลย 3 วัน", not only in red. The due day itself is not late.
- **No tester** (ยังไม่มี Tester): nobody has it, not done, plan not completed. On a completed plan show "แผนเสร็จแล้ว" instead of a button.
- **To be judged** (รอตัดสินผล): done, but nobody chose the judgement. TMT only suggests one.
- **Tested** = every case that is not untested, so N/T and N/A count. Always "tested / total". **Pass rate** = (OK + OK w/ cond.) / (OK + OK w/ cond. + NG + Blocked), so show the tested count beside it. Percentages are cut down, never rounded up.
- The state of a plan is another thing than the state of a run. When both are shown, name the plan.

### Colours by meaning

| Colour         | Means                                                             |
| -------------- | ----------------------------------------------------------------- |
| Blue (primary) | the one main action, selection, link                              |
| Green          | OK, PASS, done, resolved, gate met                                |
| Teal           | OK with condition, ready for verification                         |
| Red            | NG, NOT PASS, overdue, reopened, gate not met                     |
| Orange         | blocked, no tester, a developer works on it, waiting for approval |
| Violet         | assigned                                                          |
| Grey           | nothing yet, N/T, N/A, closed                                     |

Severity is a dot and a word, never a pill, so that it is not read as a state. Colour never stands alone. One primary button per view. Red and orange counts at 0 are not drawn.

### Words

English keeps today's words. Thai follows the app; the ones in bold are choices made here because the app or the sketches use two forms.

| English               | Thai                                            | Note                                                  |
| --------------------- | ----------------------------------------------- | ----------------------------------------------------- |
| Overdue / 3 days late | **เลยกำหนด** / **เลย 3 วัน**                    | the app also has เกินกำหนด                            |
| No tester             | **ยังไม่มี Tester**                             | the app has ยังไม่มีผู้ทดสอบ, sketches ไม่มีคนรับ     |
| In progress (run)     | **กำลังทดสอบ**                                  | plans keep กำลังดำเนินการ                             |
| In progress (defect)  | **กำลังแก้**                                    | says what happens                                     |
| Undo                  | **เลิกทำ**                                      | the owner's word                                      |
| Blocked               | **ถูกบล็อก**                                    | some screens say Blocked                              |
| Defects               | **Defect**                                      | the app says ข้อบกพร่อง; the owner always says Defect |
| Release / No release  | รุ่นที่ปล่อย / ไม่มีรุ่นที่ปล่อย                | "รุ่น" alone is an AC model                           |
| All being tested      | **กำลังทดสอบทั้งหมด**                           | includes runs without a release                       |
| Assign / Take back    | มอบหมาย / เอารอบคืน                             |                                                       |
| Not changed           | OK, NG, N/T, N/A, Build, Tester, PASS, NOT PASS |                                                       |

Buttons say what happens and keep their name in the message after it. Errors say what happened and what to do. No text only on hover.

### Rules for every page

1. **Release:** opens with everything being tested, "no release" included and counted by itself; one release is one click; finished releases behind "รุ่นอื่น". Release summary is about one release (`single: true`).
2. Quick views show counts, exactly one is on. Everything else is behind "+ ตัวกรอง" and becomes a chip in the line below, so the first line stays one line at 1280 and nothing jumps sideways.
3. Only a lead or manager gives work to people. A tester may hand his own run back. Assign dialog: everybody, also with no work, least left first.
4. After handing out: a message with Undo. Undo works although the notification was sent.
5. Nothing overwrites a result or a text without a question. A result counts as saved only after the server's answer.
6. Information may be folded or moved, never dropped. Write in your summary where it went.
7. Roles: lead, manager, tester, developer, viewer. Buttons a role cannot use are not drawn; a short line says why when people would look for them.
8. 1440x900 and 1280x720 first: no sideways page scroll, controls at least 28 px, main ones 36. On a phone lists become cards and controls are 40 px, also segments and tabs (the shared `theme.css` does this). A tick box is drawn at 16 px; the area that takes a press is 24 px or more on a computer and 40 px on a phone.
9. Keyboard: everything reachable, visible focus, single-key shortcuts only outside text fields and also with the Thai layout.
10. Not to propose: Kanban board (after the pilot), hour logging, AI test generation, new palette, typeface or UI system. Test plans stay the controlled documents.

## 3. What must fit

**[A]** approved picture or content · **[D]** decided rule · **[P]** proposal of a review or sketch, free to improve · **[R]** only keep room. For the brief, an approved _picture_ may be improved; its content and rules stay.

### 3.1 Test runs list

Sources: `PENDING.md` A38, review report section E1 and findings, sketches `options/list-*.png` (free to improve).

- [D] Quick views with counts: all, mine, not finished, overdue, no tester. "Has NG" behind "+ ตัวกรอง".
- [D] Opens with all releases being tested, and says how many runs are hidden: "อีก 70 รอบอยู่ในรุ่น 1.1.6 · ดูทุกรุ่น".
- [P] Per run: code, scenario, build, release, plan document number, tester, due date, state, bar with words, tested / total, judgement, last result. Pass rate, plan title, topic and unit can be optional columns.
- [P] Filters: topic, sub topic, plan, plan status, tester, build, judgement, due. Sort by due date and by last result.
- [P] Groups topic > sub topic with totals (runs, overdue, no tester, bar, tested / total). Collapse all shows every topic; column titles and current group stay in view; Next goes to the top.
- [P] Search matches every typed word anywhere (code, plan, scenario, topic, build, tester).
- [P] Assign on the row and for several ticked runs; row menu: open run, open plan, copy link. CSV and compact rows exist today and stay.
- Measured today: 2 to 4 full rows in the first screen. Sketch A reached 9. `render.cjs` prints `fullRows`.
- States: main, one release, several ticked, overview collapsed, nothing found, assign dialog, phone.

### 3.2 Run page

Sources: A19, A22 to A28, A38, B29, C17; pictures in `docs/mockups/approved-queue/`; report section E2; round 7 contract, part "Web".

- **Frame:** [P] title with release, build, state, tester, due date, progress and defects in one strip instead of cards, so that work starts high (today at y = 553, sketch A at 255). [D] Position in the run, next untested, result buttons and Save & next are always visible.
- **Run information:** scenario, plan and document number, topic, sub topic, build, tester, dates, test ID, judgement, attached files, re-run of, activity. Edit, Re-run, Copy, Report, Hand back.
- **Tested unit, round 7:** [D] optional. In the closed line: class, label (Develop / Final), state. Opened: SW and EEPROM of indoor and outdoor unit, "recorded" beside "read from this unit", "Different" in words. Nine states: not recorded, recorded set, not confirmed, waiting for approval, rejected, withdrawn, approved, approved with another ID, corrected later. Actions: record the unit, read again, change, type other IDs, propose a correction. While the focus is here, no shortcut of the page works.
- **Environment, A27:** [A] pinned values and "+N", opened as groups Unit, Adapter, Phone, copy button, a 44 px bar in focus view. [D] 12 values, pins per suite (first four by default). Build is a field of the run and not counted.
- **Cases:** [A] list 40 and case 60, movable and remembered per person; sections, filter, several ticked. [D] Setting many results changes only untested cases; replacing all is a second choice.
- **Case head:** code, title, priority, type, tags, author, owner, last tested and result, precondition with reference pictures.
- **Steps, v5 stacked (A23):** [A] action, expected, picture per step, OK / NG / Blocked with 1 2 3, "ทุกขั้นตอน OK" with Shift+1. Step results are optional. [D] NG step needs a note, Blocked does not. A judged step shrinks to its result and "เปลี่ยน".
- **Focus view, v7:** [A] one case on the full screen, same bottom bar, environment bar, way back to the list.
- **Picture compare, F2:** [A] side by side, one at a time, slider over each other; paste with Ctrl+V; judge inside the window.
- **Text cases, A25:** [A] one procedure and one expected text, one result for the case. `D.hero.textCase`.
- **API cases, A25:** [A] step title from the line `METHOD path`, variables such as `{{base_url}}` from the environment, code with copy, actual response. `D.hero.apiCase`.
- **GUI cases:** [R] the owner designs these himself (C17). `A22-Run-UI-case-*` is only a reference; say that they keep today's look.
- **Result of the case:** six results with O C N B T A, actual result, note, evidence (picture, video, file) tied to a step, existing defects, create defect from an NG step (F3). [D] NG needs a text.
- **Safety, C1 to C4:** [D] keep the text until the server answered; show Saving and "ยังไม่ได้บันทึก 3 ผล · แสดง · ลองใหม่"; "ผลที่แนะนำ: OK" is saved only by a press that says so ("บันทึกเป็น OK และถัดไป"); when a colleague saved first, ask keep or replace.
- **Timers:** [A] run timer with pause, waiting time apart, idle question, Log time, time left. `D.hero.time`.
- **Sign-off:** [A] Make / Check / Approve belong to the plan: state and link here, judgement of the run with the suggestion.
- **Function results, round 8:** [R] own page. Here one closed row, "Functions 20 of 74 · 2 differ · server 0 of 4", never mixed into the case counts.
- **Spec links, A28:** [R] room for a link next to the precondition.
- States: normal, NG step with note, focus view, compare, environment and unit opened, unit waiting for approval, not saved, colleague saved first, text case, API case, all tested, viewer, phone.

### 3.3 Team

Sources: A37, team review, sketches `docs/mockups/drafts/team-page/T1..T6` (not approved, free to improve).

- [P] T1 by topic with a strip of the most loaded, most overdue and freest people (T1b: release picker). T2 the same scrolled: filter bar, titles and topic stay. T3 the "Give to" bar. T4 grouped by person, first row "nobody" (T4b: the menu for it). T5 the full load table. T6 at 1280. What each answers must stay possible, not the layout.
- [D] Releases in parallel: opens with all being tested; one at a time also possible; work in the other release is always named.
- [D] Column with **runs per person**. Also untested, NG, overdue, time left, last 7 days (progress, not hours). People without work are listed.
- [P] First answer on the page: what needs action (overdue, no tester) and who can take it.
- [P] Topic > sub topic > run with state **and** button; a person's view keeps the tester and the state of the whole run visible.
- [P] Give several runs to one person. T3: choose the person once, then one press per run, Undo in the row, the due date stays, the person's work is counted along. The review counted 81 clicks today against 23 this way.
- [D] Undo after handing out. [D] Runs of completed plans: no button, not overdue.
- [P] Sub topics without any run are a count that opens a list. Links: person to his work, dashboard with the same release.
- Seen by lead and manager only.
- States: main, one release, person chosen, several ticked, assign dialog, just given with Undo, everything handed out, phone.

### 3.4 Defect

Sources: A23 (F3), A24 (F4), A33; `approved-queue/A23-*`, `A24-*`.

- **Workflow:** [A] New, Open, Assigned, In progress, Resolved, Ready for verification, Closed; Reopened and Rejected. The next step for this role is the main button; other steps in a menu. Allowed steps: `defect.next`.
- **Fix details, F4:** [D] at Mark resolved: cause type (8, list per project), root cause and modify point are required (switch per project, on by default). [D] "Fixed in build" only at Ready for verification. Shown as a card, editable later.
- **Head:** key, title, severity, priority, state, fixing team, assignee, reporter, age, release, topic, found in build, fixed in build.
- **What happened:** expected and actual side by side, steps to reproduce with the failed step marked, environment and unit of the run, how often.
- **Evidence with origin:** [A] picture or video, "from the case, step 3" or "from the run", who, when; expected and actual labelled; the whole picture visible, not cropped. **Video of a step** with its length. Compare window as on the run page.
- **Links:** [A] run, case and exact step, plan, requirement, retest result, external tracker.
- **Comments** (developers too, A33) and **history**; state changes and comments may share one time line if both can be found.
- **Fixing team:** [A] sending it to a team assigns the team lead.
- [P] The list of defects stays one press away: next, previous, back to the same filter.
- States: resolved (main; send for verification with the fixed build), ready for verification (tester verifies), new (lead decides), in progress (developer), the Mark resolved dialog, reopened after an NG retest, closed, phone.

### 3.5 Release summary

Sources: A20 (picture of today's page), A26 (text), rules of the gate in Settings. Two options are drawn (owner, 2026-12-28).

- [A] Gate of four: open Critical 0, open Major at most 2, tested at least 95%, pass rate at least 95%. The limits come from Settings.
- **Option A, decision first:** band with the verdict, why, what to do next; four criteria as gauges with the limit marked and a link; what blocks it (open Critical and Major, untested and blocked by section); trend per build (pass-rate line and bars of open defects in two charts, switch to table); table suite > section; filters release, build, plan; print with signatures; Excel.
- **Option B, report and dashboard:** the criteria are the main figures, no number twice; charts per build with labels at the points; where defects come from; results by suite > section; printed on A4.
- [D] Keep from A20: defects per build with severity, where defects come from (not linked and without a build are said), closure rate without rejected ones, table per build, print, Excel.
- The verdict is a suggestion from numbers; people release. Never "ready" while a criterion fails.
- States per option: 1.1.8 (0 of 4), 1.1.7 (2 of 4, nearly there), 1.1.6 (4 of 4), A4. English and 1280 of the main one. `ui.paper` is the sheet.

## 4. Open points

1. Words in bold in the table above: to confirm by the owner together with the pictures.
2. "All being tested" counts the runs without a release. Chosen so that no open work is hidden; the owner only said "every release being tested".
3. With one release chosen, defects without a release are only in "no release" and "all"; the summary of a release does not show them.
4. The names of the team's real environment fields are not compared yet with those round 7 knows (B29).
5. GUI cases wait for the owner's own layout (C17).
6. "Suite" and "Sub topic" are one thing in TMT. Lists say Sub topic, the text of A26 says suite > section. These pictures say หัวข้อย่อย.
