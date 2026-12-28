# Team page: new design (draft T-B, not approved)

Date 2026-12-28. Pictures `team-*.png` in this folder, sources `src/pages/team.cjs` and `src/pages/team/`, option sketches `team-option-*.png`. Data is made up.

Evidence: the owner's messages, the review `docs/superpowers/specs/2026-12-24-team-page-review.md`, the sketches T1 to T6 and the source code. **No users were interviewed.** How often a job is done is an assumption of ours, marked (a). Click numbers are counted by hand from the design, not measured with people.

## 1. Jobs on this page

Only leads and managers can open Team (`viewTeam`), and both can hand out work (`assignTopics`).

| #   | Who     | Job                                                                | How often (a)           | Must see                                          |
| --- | ------- | ------------------------------------------------------------------ | ----------------------- | ------------------------------------------------- |
| J1  | Lead    | Hand out runs without a tester                                     | daily, more on new plan | the runs, and who has how much work, together     |
| J2  | Lead    | Find what is overdue and who has it                                | daily                   | run, days late, tester                            |
| J3  | Lead    | Move work from somebody busy or absent to somebody free            | weekly                  | the giver's runs, load of both before and after   |
| J4  | Lead    | Answer "how many test runs has each person" (the owner's question) | daily to weekly         | runs per person, open and all                     |
| J5  | Lead    | Correct a wrong hand-out                                           | sometimes               | what was just given, Undo                         |
| J6  | Manager | See how far each topic is, in both releases or in one              | weekly                  | results per topic, one release alone              |
| J7  | Manager | Compare people: done, tested, NG, time left, last 7 days           | weekly                  | one table of everybody                            |
| J8  | Tester  | See own work                                                       | daily                   | not here: **My work**. Team stays closed to them. |

J1 and J3 are the only jobs that change something, and both need two things at once: runs and load. This is what the page is built around.

## 2. Options

- **A, topic table with a "Give to" bar** (T1 and T3 drawn again): `team-option-a-th-1440.png`, `-1280.png`. Strip of the most loaded, most overdue and freest people above one wide table. Choose the person once, then one press per run.
- **B, desk** (chosen): `team-main-th-1440.png`, `team-give-th-1440.png`. Runs by topic at the left, everybody's load always at the right. Tick runs, see "now, after" for each person, press มอบหมาย (Assign).
- **C, matrix** topic by person, a cell opens its runs below: `team-option-c-th-1440.png`, `-1280.png`.

By person alone was not drawn as a fourth option: runs without a tester belong to nobody, so J1 has no home there. It is a view inside B.

### Compared

"Choose a person in a list" counts 2 clicks (open, pick). Rows are run rows fully visible in the hand-out state, group rows not counted.

| Question                                       | Today | A                        | B                                 | C                                |
| ---------------------------------------------- | ----- | ------------------------ | --------------------------------- | -------------------------------- |
| 20 runs without tester, all to one person      | 81    | 23                       | **3** (view, tick all, Give)      | about 3, before seeing the runs  |
| 20 runs shared among 5 people                  | 81    | 31                       | **26**, 14 or so with topic ticks | about 37                         |
| 3 overdue runs from the busiest to a freer one |       | 13 to 14                 | **5**                             | about 7                          |
| One run to one person                          | 4     | 3 to 4                   | **2**                             | 3                                |
| Runs per person                                |       | 1 click (by person)      | **0**                             | not shown, only cases            |
| Load of everybody while handing out            | no    | only the chosen person   | **yes, before and after**         | yes, not after                   |
| Run rows, 1440x900, top of page / scrolled     |       | 6 / 8                    | 7 / 7                             | 2 / 3                            |
| Run rows, 1280x720, top of page / scrolled     |       | 3 / 4                    | 4 / 4                             | 0 / 3                            |
| 15 people without scrolling at 1440            |       | no, 8 people             | **yes, plus the no-tester row**   | initials only                    |
| Two releases in the load                       |       | text                     | **parts of the bar**              | lost                             |
| At 30 people / 12 topics                       |       | same                     | panel scrolls, find person        | 30 columns, not readable at 1280 |
| Phone                                          |       | cards                    | cards and a sheet                 | no                               |
| Lost                                           |       | load of the other people | width: state pill moves at 1280   | run count, overdue run, release  |

The review found that ticking saves nothing for 20 runs to one person (24 clicks against 23 for the bar). That is right when every run is ticked alone: B then needs 22. The saving comes from the box on a topic and on the title, which the review did not count.

"81 for 5 people" is the review's own count of four clicks per run plus the filter; "14 or so" holds only when the work can be split by topic (tick topic, Give, for each group).

### Decision: B

1. The lead decides **who** by comparing loads. Only B shows all loads while choosing, and what each load becomes.
2. It needs the fewest clicks in every job that changes something, and has no mode to switch on or leave.
3. The owner's question is answered on opening.
4. It costs width. Measured, it hardly costs rows: B and A are within one run row of each other, either way. At 1280 a run takes three lines and only 4 fit; this is B's weakest point (A: 3 to 4).

C is a good report of who works on which topic, and a poor desk. It could return in Reports if the owner misses it.

## 3. Kept from T1 to T6, changed, and why

| T1 to T6                                            | Now                                                                                                                                                                               |
| --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Topic, sub topic, run tree with state and button    | **Kept**                                                                                                                                                                          |
| Release picker (T1b), all being tested on opening   | **Kept**, always one click                                                                                                                                                        |
| Quick views, titles that stay while scrolling (T2)  | **Kept**                                                                                                                                                                          |
| Undo in the row (T3)                                | **Kept**, plus one Undo for the whole hand-out                                                                                                                                    |
| By person (T4)                                      | **Kept as a view**, now the full table of T5; click a person to see the runs                                                                                                      |
| Load table (T5)                                     | **Kept** in By person, without sideways scroll at 1280                                                                                                                            |
| Strip: most work, most overdue, freest (three each) | **Replaced** by the panel with everybody. The strip hid 7 of 15 people                                                                                                            |
| "Give to" bar: person first, then one press per run | **Replaced** by ticks: runs first, then person. The person is chosen with the load in view                                                                                        |
| Assign dialog                                       | **Replaced** by one assign panel: person, due date, take back, load now and after. On Team it is the right side, on Test runs and the run page the same component is a side sheet |

**This opens decision 6C again** (hand out one run at a time). See open question 1.

## 4. The page

### 4.1 Pictures

| Picture                                                                 | Shows                                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `team-main-th-1440`, `-en-1440`, `-th-1280`                             | Opening: 12 topics folded, everybody's load                                              |
| `team-topic-th-1440`                                                    | One topic open down to a run and its sections                                            |
| `team-give-th-1440`, `-en-1440`, `-th-1280`                             | Topic 03 ticked: 3 runs, 38 cases, load now and after                                    |
| `team-giveScrolled-th-1440`                                             | The same scrolled: bar, titles, topic and panel stay                                     |
| `team-giveTopic-th-1440`                                                | A tick on a folded topic takes the runs without a tester; the others are a second choice |
| `team-given-th-1440`                                                    | After assigning: rows stay, message with Undo in the panel                               |
| `team-loadFail-th-1440`, `team-noaccess-th-1440`                        | Loads could not be read; no permission                                                   |
| `team-conflict-th-1440`                                                 | Another lead was faster with one of the 3 runs                                           |
| `team-people-th-1440`, `-th-1280`                                       | By person                                                                                |
| `team-person-th-1440`                                                   | One person opened                                                                        |
| `team-move-th-1440`                                                     | Three overdue runs of the busiest person, to somebody else or back                       |
| `team-release-th-1440`                                                  | 1.1.8 alone, overdue view                                                                |
| `team-allgiven-th-1440`, `team-empty-th-1440`                           | Everything has a tester; no runs at all                                                  |
| `team-phone`, `team-phonebar`, `team-phonegive`, `team-phonepeople` 390 | Phone                                                                                    |

### 4.2 Words that need one meaning

- **Can be handed out**: the run is not done and its plan is not completed (`runCanChangeHands`, exists).
- **Open runs, cases left, no tester, overdue** count only such runs. Cases left = untested cases.
- **All runs** counts every run in scope, also of completed plans. A line under the table says how many unfinished runs of completed plans are inside. So "Not finished" (104) is 2 more than open runs (102).
- **Overdue**: due date before today and can be handed out. Decided by the owner: a completed plan is not overdue.
- **Who has a run**: its tester. Today's load query also counts a person who has only single cases of a run, so one run can count for two people and columns do not add up. New rule: runs belong to the tester; cases given one by one count as cases left for the person who must test them. A line in the opened person names them ("and 6 cases in 2 runs of others").

### 4.3 Release

- Opens with all releases being tested **and** runs without a release. One release, no release, or a finished one with one click. The choice is in the address (`?release=`), so a link or reload keeps it.
- With one release chosen, every number is of that release. The panel adds "+28" in grey for cases left in the other releases, with a light part in the bar. Sorting and the "now, after" preview use the sum of both, because a person has one working day.
- "Being tested" is the release status `active`.

### 4.4 Runs (left)

| Action                         | Result                                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Open the page                  | View All: topics folded. Any other quick view, search or filter: topics open, only matching runs, sub topic named in the row                                                                                                                                                                                                                              |
| Click a topic, sub topic       | Opens or folds. Open topics are remembered in the browser tab                                                                                                                                                                                                                                                                                             |
| Click the arrow of a run       | Sections of the run                                                                                                                                                                                                                                                                                                                                       |
| Click the run code             | Opens the run; Back returns to the same place and view                                                                                                                                                                                                                                                                                                    |
| Click a tester                 | Opens that person                                                                                                                                                                                                                                                                                                                                         |
| Tick a run                     | Ticked, panel changes to "Who gets them"                                                                                                                                                                                                                                                                                                                  |
| Tick a topic, sub topic, title | Ticks only the runs **without a tester** among those the view shows. The panel then offers "รวมอีก N รอบที่มีคนทำอยู่" as a second, explicit choice; a topic where every open run has a tester ticks nothing until that is pressed. A dash = some. No box on done runs or completed plans. In the opened person, the title ticks that person's shown runs |
| Shift + click                  | Range from the last ticked run                                                                                                                                                                                                                                                                                                                            |
| "Assign" on a row              | Ticks this run and puts the cursor in "Find person"                                                                                                                                                                                                                                                                                                       |
| Change view, search, release   | Ticks stay. If some are hidden the panel says "2 of 5 chosen are not shown · Show them". Nothing hidden is given without this line                                                                                                                                                                                                                        |

Numbers in a topic row are always of the whole topic in the chosen release, not of the filtered rows. Topics with nothing in the view are not listed. Sub topics without any run: one line "26 sub topics have no runs · See list", which opens the list with a link to Test plans.

### 4.5 People (right)

| Action                         | Result                                                                                                                                                                                                                                                                           |
| ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nothing ticked                 | First row No tester, then people with least left first. Button turns the order round                                                                                                                                                                                             |
| Click a person                 | Opens that person in By person. No tester row: opens that quick view                                                                                                                                                                                                             |
| Something ticked               | Runs, cases and time chosen; a red line when overdue runs go along; find person; due date                                                                                                                                                                                        |
| Per person                     | "12 → 50", solid = now, striped = added. The present tester goes down and has no button                                                                                                                                                                                          |
| Order                          | People whose runs are ticked come first, under Take back, with their load going down; then least left first. Frozen after each tick except for that group, so names under the pointer do not move while the choice is made                                                       |
| Whose runs                     | A line says it: "2 without a tester · 3 taken from Tester B"; more than three givers: "7 taken from 5 people", names in the tooltip. The chosen runs are listed with plan number and topic, each removable; overdue ones change "เลยกำหนด" for giver and receiver in the preview |
| While the ticked runs load     | A folded topic is ticked at once; the panel says "Counting" with grey bars, and Give is off until the answer is there. If it fails: the box goes back, message with Try again                                                                                                    |
| Blue button                    | Follows the pointer or the arrow keys, first in the order at the start. It is not a recommendation: Tester skills are not known to TMT                                                                                                                                           |
| Take back                      | First row, only when a ticked run has a tester                                                                                                                                                                                                                                   |
| Due date                       | "Keep" by default. A date is set for all ticked runs together with Give; "Set only the date" is in the same menu and keeps the testers                                                                                                                                           |
| Mixed testers in the selection | A person who already has some of the runs only gets the rest. If they have all: "Has them", no button                                                                                                                                                                            |

**A run that is partly tested** (7 of 20) moves as a whole. Its results stay with whoever recorded them; only the 13 untested cases count as load for the new tester. Proposed: a running timer of the earlier tester is paused; whether today's code does this was not checked.

Cases given one by one to somebody stay with that person. The panel says so when it is so ("4 cases stay with Tester A") and does not count them in "after".

### 4.6 Give, then Undo

1. **Trigger**: Give. No confirm window, because Undo is there.
2. **Rule**: all ticked runs in one request; each with the tester the lead saw. The API changes only runs that still have that tester, can be handed out, and the person is an active tester or lead.
3. **Feedback**: the button shows a spinner, the others are off, ticks stay. No optimistic change: the server decides about conflicts. On success rows turn green with "Just given" and Undo, numbers move, ticks go away. The panel says who, how many and which topic, with "เลิกทำทั้ง N รอบ". It is in the panel, not a floating message, so it covers no row.
4. **Undo**: until the view changes or the page is left. It gives every run back to the tester and date it had, and only if tester **and** date are still what this hand-out made them. A run changed by somebody else meanwhile is left alone and named. The new person gets a second message "RUN-2 was taken back". The first message is not deleted (the owner accepted this).
5. Given rows stay in place in "No tester" although they no longer match, until the view changes. The number in the view button is right at once.
6. Undo must work also when the earlier tester has left the project. Today `assertAssignee` refuses that person, so Undo leaves such a run without a tester and says so.

### 4.7 Keyboard

| Key             | Where          | Does                                                  |
| --------------- | -------------- | ----------------------------------------------------- |
| Tab, Shift+Tab  | page           | bar, list, panel in this order                        |
| Up, Down        | list           | next row; Left and Right fold and open (tree grid)    |
| Space           | list           | tick                                                  |
| G               | list, ticked   | to "Find person" (shown in the tooltip)               |
| Up, Down, Enter | Find person    | choose a person, give                                 |
| Esc             | panel          | back to the list, ticks stay; again: clears the ticks |
| Ctrl/Cmd + Z    | not in a field | Undo of the last hand-out while it is offered         |

After assigning, focus goes to the Undo in the panel; after it is used or left, to the first row still without a tester. This repairs Minor 11 of the review (focus jumps to the top). Changes are announced in a polite live region.

### 4.8 States

| State                    | What is shown                                                                                                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loading                  | Bar and titles at once, grey rows in list and panel, each part when it arrives. A new view keeps the old rows, dimmed                                                                                 |
| No runs                  | `team-empty`: why, and one button to Test plans. People stay visible                                                                                                                                  |
| Everything has a tester  | `team-allgiven`: says so, offers the overdue runs                                                                                                                                                     |
| Search finds nothing     | "No run matches", button Clear search                                                                                                                                                                 |
| Only one person          | Panel stays; nothing special                                                                                                                                                                          |
| List fails               | Message and Try again in the list; panel still works                                                                                                                                                  |
| Load fails               | Panel says loads are missing and Try again. Giving still works, without "now, after"                                                                                                                  |
| Give fails (network)     | Nothing changes on the page, ticks stay, message with Try again. The retry is safe: a run that already has the wanted tester and date counts as given, so a lost answer does not look like a conflict |
| Give fails in part       | `team-conflict`: given ones green, the others amber with the reason in the row. The message counts both; Undo is for the given                                                                        |
| Plan completed meanwhile | Same, "The plan has been completed"; the tick box goes away                                                                                                                                           |
| Person left the project  | Whole request refused, name disappears, message                                                                                                                                                       |
| No permission            | Tester, developer, viewer: no menu entry; the address shows "Team is for leads and managers" with a link to My work                                                                                   |

### 4.9 By person

- Full width, one row each: all runs, done, open, overdue, tested, cases left, cases left per release, time left, NG, last 7 days, and a total. No tester first, then most left first. Click a title to sort. Quick views: everybody, has overdue work, nothing left. People without work are listed.
- More than 3 releases at once: the release columns fold into the bar with the numbers in its tooltip.
- **One person**: figures, previous and next person, a link to their work, runs with the nearest due date first, finished runs folded at the end. The panel stays, so work is moved here the same way (`team-move`). A run whose tester is somebody else, but with cases of this person, names the tester and shows the state of the whole run.
- Phone: this tab shows the panel list; the other columns are in the opened person.

### 4.10 Phone

Topics as cards. Ticks open a bar at the bottom "3 runs · 38 cases · Choose person", which opens the sheet `team-phonegive`. It is `team-phonebar`; the sheet leaves out the list of chosen runs to keep the people in view. All targets at least 40 px. No information is removed.

## 5. Where today's information went

| Today                                        | New place                                                                                         |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Load table above the topics (all columns)    | By person, all columns; short form always in the panel                                            |
| Runs per person (added in step 1)            | Panel "open / all", By person                                                                     |
| Page subtitle, state pill of a topic row     | Removed: the pill said the same on all 12 rows. The counts of done runs stay                      |
| Finished runs inside a topic                 | Folded as "เสร็จแล้ว N รอบ", after the open ones (overdue, no tester, due date)                   |
| Topic header with results and state          | Results and counts the same, the state pill removed (above); totals of all results under the list |
| Sub topics without runs, one empty line each | One count line that opens the list                                                                |
| Judgement OK/NG of a run                     | Test runs and the run page; not needed to hand out. NG count stays in the row                     |
| Sections of a run                            | Arrow in the run row                                                                              |
| Assign dialog: person, date                  | Assign panel                                                                                      |
| Group by menu in View options                | Buttons By topic, By person                                                                       |
| Release chip, one release                    | Release buttons, all by default                                                                   |
| Person, unassigned, overdue filters          | Click a person; quick views; "+ Filter" (person, team, topic, state, build, due)                  |
| Last 7 days, time left, NG per person        | By person and the opened person                                                                   |

## 6. Critique of the choice

**Nielsen.** Status: load and counts always in view; good. Match with the real world: "Give" and "Take back" are plain words. Control: Undo, Clear, nothing is a mode. Consistency: the same filter bar as Test runs and Defects; the panel is new, but one pattern in two views. Error prevention: preview, hidden ticks named, no box where nothing can change; **risk**: tick all and Give is two clicks for 20 runs, answered by the line with runs and cases, and Undo. Recognition: names and loads are listed, no memory needed. Efficiency: section 2, keys. Minimal design: the panel is dense; bars use one colour family, red only for overdue. Error recovery: 4.8. Help: page help and one hint line in the panel's foot.

**What I corrected after looking at the pictures**: names were cut in the panel; the message covered the panel; it now stands inside the panel; the conflict row had colour without words; with one release the order looked wrong until "+ other releases" was added; the phone sheet stuck to the top; in a move the person who gives was at the end of the panel, out of sight, and is now first.

**After the review of 2026-12-28:** a topic tick no longer takes other people's runs; the preview counts overdue runs; open runs come before finished ones; "เลย" reads "เลยกำหนด" and the taking person's line reads "งานลดลง"; the Undo text names the number of runs; rows of the people table that do not add up say "ปิดแผนแล้ว N"; a note under the totals says why untested (1,172) and cases left (1,155) differ. All findings for this page were taken.

**Weak points that remain**

- At 1280x720 only 4 run rows are fully visible while handing out.
- Load counted in cases says nothing about hard and easy cases. Time is shown beside it, as far as estimates are filled in.
- The page cannot know who can test what, or who is on leave. The lead can.
- In By person at 1280 thirteen columns are tight; a name longer than about 14 letters is cut, with the full name in a tooltip.
- Two people with the same initials look alike; names are always written beside them.

| Runs  | Behaviour                                                                                                                                                                                                                                                                        |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 50    | A handful of topics; all could be open, but the opening rule stays the same so that the page is predictable                                                                                                                                                                      |
| 300   | As drawn (236). Topics folded, 12 rows. Only filtered runs come from the API                                                                                                                                                                                                     |
| 3,000 | Still 12 rows and the people. Runs load when a topic opens, 50 at a time with "Show more". "No tester" may have hundreds: tick on the title takes all that match, says "all 240", and one request takes up to 200 (limit from the backend; more is sent in parts, with progress) |

## 7. API and database

**No database change is needed.** Tester and due date are columns of the run; "just given" and Undo live in the page; the history is the activity log, which today does not keep the earlier tester: add `from` to its data.

1. **Runs by topic** `GET …/topics`: several releases and "no release" in one request (today one; without a choice it takes the newest). Return totals per topic and sub topic with people, overdue and no-tester counts; runs of one topic or of one view paged, like `GET …/runs/groups`.
2. **Load** (workload query): the same release choice; everybody who can be given work, also with zero; all runs, open, done, overdue, tested, cases left, time left, NG, last 7 days; cases left split per release; and the total of all active releases.
3. **Overdue** without completed plans in both, and in Test runs, so the three pages agree.
4. **Give several** `POST …/topics/assign-runs`: `{ items: [{ runId, expectedTesterId, expectedDueDate, testerId, dueDate? }] }`, answer per run `given | changed_by_other | plan_locked | done | not_found`, with the present tester. A run already in the wanted state is `given`. Partial success is a 200. Undo uses the same call with testers and dates swapped, with `undo: true` for the wording of the messages. The old one-run call stays for the run page and My work.
5. **Conflict check**: today the last write wins without a word. `expectedTesterId` and `expectedDueDate` end this, for Give, for Undo and for "Set only the date".
6. **Messages**: one per person and hand-out ("You were given 3 runs"), not one per run; also tell the person who loses runs (today they are not told). A message about several runs links to My work, about one run to the run. Both use the existing kind `assigned`: the kind is a database enum, and a new one would need a migration.
7. **Selection** `GET …/topics/selection` with the same release, view, search and topic: all runs that can be handed out, each only id, tester, due date, cases left, minutes, overdue. Needed because folded topics have no runs in the browser, but the preview and the conflict check need them. Read when a topic or the title is ticked.
8. **Limits** in `GET /options`: runs per request, runs per page.

Not to change: roles. `assignTopics` guards the new call.

## 8. Size by steps

| Step | Content                                                                          | Size   |
| ---- | -------------------------------------------------------------------------------- | ------ |
| 1    | API 1 to 3: releases, load, overdue, with tests                                  | medium |
| 2    | API 4 to 8: give several, conflict, messages, selection, with tests              | medium |
| 3    | Page: bar, topic list, panel for reading, loading and error states               | large  |
| 4    | Ticks, "who gets them", Give, Undo, conflict, keyboard                           | large  |
| 5    | By person, one person                                                            | medium |
| 6    | Phone, help text, Thai and English words, manual, comparison with these pictures | medium |

Steps 1 and 2 can be done at the same time. 3 needs 1; 4 needs 2 and 3. Each step can be released alone: until step 4 the present dialog stays behind "Assign". The assign panel is built once, in step 4, and used by Test runs too.

Not in this size, possible later: "Share evenly" that proposes a split of the ticked runs, to be confirmed by the lead.

## 9. Open questions for the owner

1. **May several runs be given at once?** This opens decision 6C (one run at a time). Recommended: yes, 3 clicks instead of 81 when all go to one person, 22 when each run is ticked alone, with preview and Undo. If no, the panel stays and each press gives one run.
2. **Tell the person who loses a run?** Today only the receiver is told. Recommended: yes, one message per hand-out.
3. **Is load measured in cases left, with time beside it?** Recommended: yes; time is only right where every case has an estimate.

For runs per person, releases side by side, Undo after the message and completed plans, his answers are used as given. Words shared by the four screens are asked in the foundation's list, not here.

Not drawn: the loading state, a list that fails to load, a network failure while assigning.
