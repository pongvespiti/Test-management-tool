# Test runs: list and run page (draft, 2026-12-28)

Status: **draft for the owner, not approved.** Pictures are `test-runs-*.png` (list, tag R1) and `test-run-*.png` (run page, tag R2). Sources: `src/pages/`.

**Evidence used.** The owner's messages, the review of 2026-12-27 (`docs/superpowers/specs/2026-12-27-test-runs-review/`, measured in a copy of the app) and the source code. **Nobody was interviewed and no user has tried these screens.** [M] = measured in a picture or in the review, [Est] = my estimate. The pictures do not work; clicks are counted from the drawn steps. "C1", "M4" and so on are the numbers of that review.

## 1. Jobs per role

How often is an estimate from the role texts and from the team's numbers (about 230 open runs, 14 testers), not a measurement.

| Role                         | Job on the list                                         | How often [Est]    | Job on the run page                                         | How often [Est]       |
| ---------------------------- | ------------------------------------------------------- | ------------------ | ----------------------------------------------------------- | --------------------- |
| Tester                       | Go on with my own run (mostly from My work)             | A few times a day  | Read a case, judge steps, save, go to the next untested one | 50 to 200 times a day |
|                              |                                                         |                    | Record an NG with a text, a picture and a defect            | A few times a day     |
|                              |                                                         |                    | Check which unit and phone the case is for                  | Several times a day   |
| Lead                         | What is late, what has no tester, what can I judge now? | Daily              | Look into one NG, judge a finished run                      | Daily                 |
|                              | How far is topic X in both releases?                    | A few times a week | Give cases to a second person, set many cases to Blocked    | Weekly                |
| Manager                      | Same questions, assigns                                 | Daily to weekly    | Read results, judgement, environment                        | Weekly                |
| Viewer (executive, customer) | What is late? How far are we? (has no Team page)        | Weekly             | Read one run                                                | Seldom                |
| Developer                    | Find the run of a defect                                | Mostly by link     | Read the failed case, its unit, build and pictures          | Per defect            |

Two conclusions decide the design: **on the list the first question is "which run next?"**, and **on the run page one action is repeated a hundred times a day**, so safety and speed of saving weigh most.

## 2. Options and scores

Sketches: `test-runs-options-list-th-1440.png` and `test-runs-options-run-th-1440.png`. "Nothing to relearn", "no database change" and "looks like the earlier picture" give no points any more.

### List

|                                              | LA topic table                    | LB urgency queue                         | LC topic x release     | **LD: LB and LC in one table (chosen)**                                            |
| -------------------------------------------- | --------------------------------- | ---------------------------------------- | ---------------------- | ---------------------------------------------------------------------------------- |
| "What is late, and what do I do about it?"   | 1 click, then open the row        | 0 clicks                                 | 1 click per topic      | **0 clicks; the action is on the row**                                             |
| "How far is topic X in both releases?"       | 1 click, one sum for both         | Not answered                             | 0 clicks               | **1 click, releases side by side**                                                 |
| Give a run without a tester to somebody      | 1 click, then the dialog          | 0, then the dialog                       | 2, then the dialog     | **0, then the dialog**                                                             |
| Full run rows on the first screen, 1440/1280 | 9 / 6 [M]                         | 9 / 6                                    | 4 with one cell open   | **9 / 6 [M]**                                                                      |
| All 12 topics on one screen, 1440/1280       | Yes / short scroll                | No                                       | Yes                    | **Yes / 11 of 12 [M]**                                                             |
| 3,000 runs                                   | 300 pages, action found by filter | Open work stays small, closed part grows | Grows with topics only | **Open groups stay small; the closed group is folded; the overview stays 12 rows** |
| What is lost                                 | Urgency only by filter            | Topic order (needed next to the report)  | Two steps to every run | Topic order needs one click; one more switch to understand                         |
| Score (of 5): usefulness / speed / clarity   | 3 / 3 / 4                         | 4 / 5 / 4                                | 3 / 2 / 3              | **5 / 5 / 4**                                                                      |

Also looked at: a plain "sort by urgency" (loses the counts per kind), tiles with numbers on top (80 px, repeats the quick views), a different start view per role (two people would see different things under one address; the Team page answers "who", this page "which run").

### Run page

|                                               | RA one strip                                | RB tabs             | RC one case with a map   | **RD one frame that grows (chosen)**                                   |
| --------------------------------------------- | ------------------------------------------- | ------------------- | ------------------------ | ---------------------------------------------------------------------- |
| Work area starts at y, today 553 [M]          | 255                                         | 220                 | 305                      | **223 [M]; focus view 88 [Est]**                                       |
| Its height, 1440 / 1280 [M]                   | 631 / 451                                   | 666 / about 486     | 581 / not drawn          | **665 / 485, bar included**                                            |
| Case rows on opening, 1440 / 1280 (today 2/0) | 9 / 5                                       | 9 / not drawn       | 0                        | **10 / 6 [M]**                                                         |
| Check unit or environment while testing       | Pinned values; opening pushes the case down | The case disappears | 1 click                  | **Pinned values; 1 click, the case and the typed text stay**           |
| Results, saving and position in view          | Always                                      | Always              | Always                   | **Always**                                                             |
| Pass one case of 5 steps                      | 2 keys or 2 clicks                          | Same                | Same                     | **Same**                                                               |
| Full width for long testing                   | A second layout (v7)                        | A second layout     | Yes                      | **F: the same parts, no second layout to learn or to build**           |
| What is lost                                  | Nothing                                     | Overview of the run | Names of the other cases | The case list is covered while the unit panel is open (one click back) |
| Score (of 5): speed / safety / clarity        | 4 / 4 / 4                                   | 3 / 3 / 3           | 4 / 4 / 3                | **5 / 5 / 4**                                                          |

"Safety" is mostly the same in all options, because the saving rules of section 5 belong to every one of them. RD wins there because nothing pushes or closes the form.

## 3. Decision

**List: LD.** One table with a switch "จัดกลุ่มตาม: ความเร่งด่วน | หัวข้อ | ไม่จัดกลุ่ม". It opens by urgency, because that is the daily question of the lead, because viewers have no other page that answers it, and because open work stays readable however many runs are closed. "หัวข้อ" folds to one row per topic with one column per release.

**Run page: RD.** Two lines of run information, then one frame of the window height: left panel (cases, unit, time, defects), the open case, and a bar that never moves. **F** takes the menus away and puts the result fields beside the steps.

## 4. Pictures

| Picture                                                     | Shows                                                          |
| ----------------------------------------------------------- | -------------------------------------------------------------- |
| `test-runs-main-th-1440`, `-en-1440`, `-th-1280`, `-th-390` | List as it opens (by urgency); phone                           |
| `test-runs-overview-th-1440`, `-th-1280`                    | By topic, folded: the overview                                 |
| `test-runs-topic-th-1440`                                   | One topic open and scrolled; headings stay in view             |
| `test-runs-empty-th-1440`                                   | Search without a hit, with the hits in completed releases      |
| `test-runs-assign-th-1440`                                  | Three runs ticked, assign dialog of the Team page              |
| `test-run-main-th-1440`, `-en-1440`, `-th-1280`             | Open run, step 3 of 5 is next                                  |
| `test-run-ng-th-1440`, `-th-1280`                           | NG step with text, expected picture, my picture, suggested NG  |
| `test-run-noresult-th-1440`                                 | Enter without a result: nothing saved, the page stays (C2, C3) |
| `test-run-unit-th-1440`                                     | Unit and environment open, the case stays                      |
| `test-run-conflict-th-1440`                                 | Somebody else recorded a result first (C4)                     |
| `test-run-unsaved-th-1440`                                  | Three results not saved yet (C1, M13)                          |
| `test-run-bulk-th-1440`                                     | One result for many cases (M4)                                 |
| `test-run-focus-th-1440`                                    | Focus view, all steps judged, suggested OK (C3)                |
| `test-run-gui-th-1440`                                      | Picture compare for a GUI case                                 |
| `test-run-phone-th-390`                                     | Run page on a phone                                            |

All numbers come from the shared made-up data and are checked by `src/check.cjs`. The GUI case and the three steps of UO-061 are samples outside the totals.

## 5. Rules for the developer

### 5.1 List

**Groups by urgency.** Each run stands in exactly one group, the first that fits. One pure function in `packages/shared`; the API uses the same rule in SQL.

| Order | Group                       | Rule                                                            | Sorted by                 | Action on the row (lead, manager) |
| ----- | --------------------------- | --------------------------------------------------------------- | ------------------------- | --------------------------------- |
| 1     | เลยกำหนด / Overdue          | Not done, due date before today                                 | Due date, oldest first    | Change tester, or Assign          |
| 2     | ยังไม่มี Tester / No tester | Not done, no tester (`runNeedsTester`)                          | Due date                  | Assign                            |
| 3     | Due within 7 days           | Not done, due from today to today + 7                           | Due date                  | Change tester                     |
| 4     | To be judged                | Done, no judgement                                              | Most NG first, then due   | Judge                             |
| 5     | Later                       | Not done, later due date or none                                | Due date, none last       | Change tester                     |
| 6     | Closed                      | Judged, or the plan is completed. **Checked before all others** | Last result, newest first | none                              |

- The groups add up to the number of runs in view (14 + 17 + 17 + 60 + 54 + 74 = 236). The button "ยังไม่มี Tester" says 20; the group header therefore says "อีก 3 รอบอยู่ในกลุ่มเลยกำหนด". Never show the two numbers without that text.
- Every group opens with 5 rows and "แสดงอีก N รอบ" (loads the rest, 50 at a time). Closed is folded. An empty group is not shown.
- For a tester's own run the action is "เริ่มทดสอบ" or "ทดสอบต่อ" and opens the next untested case. A viewer or developer has no button; the row opens the run.
- "หัวข้อ": topics in the order of the topic number, folded. A click opens sub topics and runs. Each release has a column; with more than three releases the newest three are shown and the rest are one column "รุ่นอื่น". An open run shows its bar in the column of its release. The last row is the total of the filter, not of the page.
- "ไม่จัดกลุ่ม": one row per run, headings sort (due date, last result, run code, tested, state), ordinary pages. Page buttons exist only here. Next goes to the top (M7).
- The choice of grouping, release, filters, sort and open groups is in the address; the last grouping is also remembered per person. An address always wins.

**Click and key**

| Trigger                 | What happens                                                                                                                                          |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Click on a row or Enter | Opens the run. Ctrl click opens a new tab. Back returns to the same place, with folds and scroll                                                      |
| Action button           | Assign and Change tester open the dialog of the Team page; Judge opens the run with the judgement form                                                |
| "⋯"                     | Open, Report, Edit, Re-run, Duplicate, Assign, Remove, each only with the right; a disabled entry says why                                            |
| Quick view              | Filters at once; counts follow release, search and the other filters. One view at a time                                                              |
| Typing in search        | After 250 ms. Every word must match somewhere: run code, scenario, plan number and title, topic, sub topic, release, build, tester (M9)               |
| Tick                    | The second line of the head becomes the selection bar; rows do not move. Ticks stay while filtering, and the bar says "N ที่เลือกไม่อยู่ในตัวกรองนี้" |
| Esc                     | Closes the open menu, then clears the ticks. Never closes a changed form without a question (M12)                                                     |

**"+ ตัวกรอง"** holds: topic, sub topic, plan, plan status, build, tester, run state, due, judgement, **has NG**, **waits for judgement**. Each becomes a chip.

**States**

- Loading: head and filters at once, 8 grey rows of the final height. When a filter changes, the old rows stay, dimmed, until the new ones arrive.
- Empty project: "ยังไม่มีรอบทดสอบ" with "รอบทดสอบใหม่" (or, without the right, "ขอให้หัวหน้าทีมสร้างรอบ").
- No hit: as drawn: what was searched, hits in completed releases with one click, clear all.
- Error: the last rows stay with a bar "โหลดข้อมูลล่าสุดไม่ได้ · ข้อมูลเมื่อ 10:41 · ลองใหม่". A full error only when there is nothing to show.
- No right to the project: the usual no-access page. A missing right for one action hides its button.
- Conflict: two leads assign the same run. The second save sends the tester it saw; if that changed, the dialog says who has the run now and asks again.

### 5.2 Run page, layout

- The page itself never scrolls (M2). The list and the case each scroll; the strip, the position row and the bar stay.
- The open case and the step in work are always scrolled into view. The width of the list is kept per person as today; default 40%, 37% up to 1300 px.
- Strip, line 1: tested, bar, results. A click on a result filters the list, a second click clears it. "ผ่าน 92%" says in its tooltip what it is counted from (m4). Judgement opens the judgement form.
- Strip, line 2: unit, up to three pinned values, "+อีก N ค่า", time, defects. Each opens the matching panel at the left. The list keeps its filter, ticks and scroll position.
- Below about 1300 px the remaining time, the suggested judgement and the save text shorten to an icon with a tooltip; nothing is removed. Six results, Save and "บันทึกเป็น NG และถัดไป" fit at 1280 [M].
- **Focus view (F):** same frame, no menus, 88 px of head. The result fields stand beside the steps when the case has at least 1,000 px, otherwise below. Esc leaves it, but first closes an open menu or window. Unsaved text stays. The address keeps `focus=1`, so a reload stays there; the choice is not remembered for the next run.
- **Finished run:** when the last case is saved, the case area shows "ครบ 120 เคสแล้ว", the suggested judgement, the list of NG and blocked cases, and "ตัดสินผล" for those who may.
- **Read-only** (viewer, developer, completed plan): no bar and no step buttons; results, notes and pictures are shown as text. The reason stands in one line ("แผนนี้ปิดแล้ว").
- **Text case** (no steps, e.g. NT-014): expected text in full, the actual result field directly under it, same bar. **API case** (e.g. API-012): request and expected answer as code with "คัดลอก", then the actual answer.

### 5.3 Keys

All shortcuts read the **physical key** (`event.code`), so they work with the Thai layout (C2). They are off while the cursor is in a text field, a menu or the unit panel.

| Key         | Action                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------- |
| 1 / 2 / 3   | Current step OK / NG / Blocked                                                                                  |
| Shift 1     | All steps that are not judged yet become OK. Undo for 10 seconds. NG and blocked steps stay                     |
| Up / Down   | Previous / next step in a case with steps                                                                       |
| O C N B T A | Result of the case                                                                                              |
| Enter       | Save and go to the next untested case. Ctrl Enter does the same from a text field, except the step note (below) |
| J / K       | Next / previous case, without saving; typed work stays as a draft                                               |
| U           | Next untested case                                                                                              |
| F / Esc     | Focus view on / off                                                                                             |
| V           | Compare the pictures of the current step                                                                        |
| Ctrl V      | Puts a picture on the current step, or on the case when it has no steps                                         |

**In the text of an NG step** (the cursor is there right after `2`): Enter ends the text and goes to the next step, as in the approved v7; with no text it stays. Shift Enter makes a new line. Ctrl Enter ends the text and saves the case. Esc only leaves the field, never the focus view or the compare window. Afterwards 1, 2, 3 work again. A `2` on the last step works the same; Enter then puts the cursor back on the steps and a second Enter saves.

**"Next untested"** (U, and after Save): the next untested case in list order **inside the current filter and search**, then from the top of the list again. UO-049 is therefore found after the last case. If the filter has none left but the run has, the page stays and says "ไม่มีเคสที่ยังไม่ทดสอบในตัวกรองนี้ · อีก 12 เคสในรอบ" with a button that clears the filter. Under the filter NG or Blocked, where nothing is untested (a retest), Save goes to the next case of that filter. With none left in the run the finished panel of 5.2 opens.

Keys pressed while the next case is loading are kept and used on that case only when it is on the screen; at most one result and one Enter (M5). A held key counts once. Up and Down no longer change the case when the case has steps; J and K do.

### 5.4 Saving a result

**Which result is saved.** The one the person chose; otherwise the suggestion from the steps; otherwise none.

- Suggestion: any NG step gives NG; else any blocked step gives Blocked; else all steps OK gives OK; else no suggestion.
- A suggestion is outlined in the bar and written in the button: "บันทึกเป็น OK และถัดไป". Pressing it is the confirmation (C3). A chosen result is filled. A choice that differs from the suggestion wins and stays; one line says "ขั้นตอนที่ 3 เป็น NG แต่ผลเคสเป็น OK".
- **Enter without a result** saves nothing and stays: "เลือกผลก่อนบันทึก หรือกด J เพื่อข้าม". The six buttons get an outline until a result is chosen.

**NG needs a text.** The note of an NG step counts; it is copied into "ผลที่เกิดขึ้นจริง" until somebody edits that field. If all are empty, Save stays, moves the cursor into the field and says "บอกสั้น ๆ ว่าต่างจากที่คาดอย่างไร". The server refuses it too (`NG_NEEDS_TEXT`), also for bulk results. Import and API tokens: see section 8, question 4.

**What happens on save**

1. The draft is copied into a queue on this computer (per person, run and case) and the next case opens at once.
2. The bar says "กำลังบันทึก UO-058…", then "บันทึก UO-058 แล้ว 10:42". The draft is deleted **only after the server's answer** (C1).
3. The progress counts only what the server has. Until then the row shows the result with "รอบันทึก".

**Failure**

| Answer                        | What the person sees and what happens                                                                                                                                                     |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No answer, or 5xx             | Yellow line over the bar with the number, "แสดง" (list) and "ลองใหม่". Tries by itself every 15 s and when the network is back. Testing goes on. The line does not cover the buttons (m6) |
| Session expired               | "เข้าสู่ระบบอีกครั้งเพื่อบันทึก 3 ผล" with the login in a window. Another person logging in does not see or send these results                                                            |
| Result changed meanwhile, 409 | The conflict window, see below. In the queue it waits: "1 ผลต้องให้คุณเลือก", it never opens over the case in work                                                                        |
| Not allowed, plan completed   | "แผนนี้ปิดแล้ว ผลที่พิมพ์ไว้ยังอยู่ในเครื่องนี้" with copy and delete. No more tries                                                                                                      |
| Refused text (400)            | The case opens again with the field marked                                                                                                                                                |
| Closing the tab with a queue  | The browser asks. The queue is still there next time, also on My work                                                                                                                     |
| A refresh of the page fails   | The page stays with its last data and "ข้อมูลเมื่อ 10:41" (M13)                                                                                                                           |

**Where it is kept:** the queue and the drafts, with their pictures and videos, are in IndexedDB. Today's localStorage holds only small texts. A picture that does not fit (the browser refuses the space) is named in the yellow line: "รูป 1 ไฟล์เก็บไว้ไม่ได้ อย่าปิดหน้านี้". The browser can still delete stored data if somebody clears it.

Pictures are uploaded before the result that names them. If an upload fails, the result waits with it; the text is saved locally in any case. Files over the limit are refused when they are dropped, not on save.

**Conflict (C4).** Opening a case loads its latest result. The save carries the id of the last result it saw (none for an untested case). If there is a newer one, the server answers 409 with it. The window shows both results with name, time and text. The cursor starts on "เก็บผลเดิม", and the Enter that was pressed for saving is ignored until it is released and pressed again. Closing keeps the other result and the own draft. "ใช้ผลของฉันแทน" saves on top of the newer id; both stay in the history. Same result and no text on both sides: no question, one line "Tester C บันทึก OK ไว้แล้ว". Assigning or commenting is not a conflict.

**Undo.** For 10 seconds after "บันทึกและถัดไป" the save text has "เลิกทำ". If the result still waits in the queue, it is taken out and nothing reaches the server. If it is saved, Undo writes a new history entry with the previous state and carries the last result id like every save, so it can meet a conflict too. The case opens again with the typed text.

### 5.5 Bulk result (M4)

Tick cases or a section, "ใส่ผล", choose. If some already have a result the window opens with **"เฉพาะ N เคสที่ยังไม่ทดสอบ" chosen**; "แทนทั้ง N เคส" is the other choice, and the button always says how many will change. If all are untested, only the text is asked. If none is untested, "replace" must be chosen by hand. NG needs the shared text. The answer says how many were set and how many skipped, with Undo for 10 seconds; Undo leaves cases alone that somebody changed in between. The server decides again what is untested, so a result recorded in the meantime is never replaced by the default choice.

### 5.6 Who may do what

| Action                          | Tester                                                            | Lead     | Manager  | Viewer, developer |
| ------------------------------- | ----------------------------------------------------------------- | -------- | -------- | ----------------- |
| Record results                  | Yes, also in a colleague's run (as today); the history shows who  | Yes      | As today | No                |
| Hand back a run                 | Only his own: the run has no tester then, the lead gets a message | Yes      | Yes      | No                |
| Give a run or cases to somebody | **No**                                                            | Yes      | Yes      | No                |
| Judge, edit, re-run, add cases  | As today                                                          | As today | As today | No                |

Only an active tester or lead of the project can be chosen (M10). The server checks this on every route that sets a tester: assign, edit, new, re-run and duplicate. Handing back asks once, keeps results and typed text, and is refused for a finished run.

### 5.7 Pictures of a step and the compare window

- Drop, choose, camera (phone) or Ctrl V put a picture on the current step. Then "ที่ควรเห็น" and "ภาพของฉัน" stand side by side in the step.
- V opens the compare window: side by side, one at a time (space changes), or slider. Zoom and position move together in both pictures. The tester may draw a frame around the difference; TMT does not judge the picture.
- 1 / 2 / 3 judge in the window, NG asks the text there. Up and Down go to the previous and next step without closing.
- No expected picture: the left side says so, with "ใช้ภาพของฉันเป็นภาพอ้างอิง" for people who may edit the case. No own picture: the right side is the drop field.
- "สร้าง Defect" fills in case, step, expected, text, unit, environment, build and both pictures.
- **The layout of the GUI case itself waits for the owner (C17).** The picture shows only the window; the page behind it is the ordinary case.

### 5.8 Other forms

- **Re-run:** the build is asked, and "Build เดิม 1.1.8.28" is written out when it is not changed (M11). One form for list and run page, also one for Edit.
- **New run and Edit:** Esc or a click outside asks when something was typed. The buttons stay at the bottom (M12).

### 5.9 Phone

List: cards with the same words, action and order. Run page: one case at a time; the button at the left opens the case list. Three daily results are visible, the other three are behind "ผลอื่น". Results and save are 40 px high or more and always in view. The current step shows its three large buttons and its picture. The left panels open over the full height. Editing the run, bulk result and picture slider are on the computer only; the menu says so.

## 6. Critique of the choice

**Nielsen's heuristics**

| Heuristic                   | Good                                                            | Weak, and what was done                                                                                                             |
| --------------------------- | --------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Visibility of system status | Save state, position, progress always in view                   | At 1280 the saved text is an icon only. Tooltip, and the text returns for any problem                                               |
| Match with the real world   | Six results and words of the controlled form                    | English and Thai mixed (Defect, Tester, Build). These are the team's words; the shared list keeps them the same on every page       |
| Control and freedom         | Undo for save, bulk and "all OK"; Esc; J skips                  | After 10 seconds Undo is gone. The history can restore                                                                              |
| Consistency                 | Same release choice, quick views and assign dialog as Team      | "ถัดไป" (J) and "ยังไม่ทดสอบถัดไป" (U) are close. The second one is coloured and is what Save uses                                  |
| Error prevention            | Enter without a result, NG without text, untested by default    | "All OK" can be pressed without reading. Kept, because long smoke tests need it; the text says it is a judgement, and Undo is there |
| Recognition, not recall     | Keys are printed on the buttons                                 | Phones have no keys and show none                                                                                                   |
| Flexibility                 | Keyboard and mouse both 2 actions per OK case                   | None                                                                                                                                |
| Minimal design              | Two lines instead of three cards                                | The run page is still dense. Focus view answers this                                                                                |
| Help with errors            | Every message says what happened, where the text is, what to do | None                                                                                                                                |
| Help                        | ⓘ stays in the page head                                        | The meaning of the groups must be in it                                                                                             |

**Microinteractions.** Trigger: one visible button and one key for each action. Rule: one place (5.4) for "which result is saved". Feedback: in the bar where the eye is; messages in the corner only for things that happen elsewhere. Modes: only two, normal and focus, with the same keys. The strongest risk is habit: pressing Enter very fast. Two rules answer it: a suggestion is written in the button, and the conflict window does not accept the same Enter.

**Amount of data**

| Runs in view | By urgency                                                                                                 | By topic                 | Limit                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------------------------------------------------ |
| 50           | Fits on about 3 screens. Groups with one or two rows look thin; acceptable                                 | Many topics with one run | "ไม่จัดกลุ่ม" is good here                                                                       |
| 300          | About 32 rows and 6 headers                                                                                | 12 rows and a total      | As drawn (236)                                                                                   |
| 3,000        | Still at most 25 open rows and 6 headers. Work without a due date collects in "Later"; it shows its number | 12 to 26 rows            | Counts come from the server; needs the indexes of section 7. More than 3 releases share a column |

Run page: 400 cases need a list that draws only the visible rows, and folded sections. Runs with 14 long steps scroll inside the case; the bar stays.

**Not tested by anyone:** a real lab computer, a real Thai keyboard, a screen reader, zoom at 200%, real pictures of GUI cases. These belong to the first week of the pilot.

**Accessibility rules:** state is never colour alone (words and icons everywhere); the save state is a polite live region, a failed save an alert; the conflict window keeps the focus inside; groups are real table row groups with a fold button; all targets are at least 24 px, on phones 40 px.

## 7. What the API and the database need

| Need                                                                                                          | Where                                            | Computed or stored                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Filters: several releases and "none", run state, overdue, no tester, has NG, waits for judgement              | `GET runs`, `runs/facets`, `runs/groups`         | Computed. `run_cases (run_id, status)` has its index. `test_runs` has none for tester or due date: add `(tester_id)` and `(due_date)`                                                                                                                                                                               |
| Search by words, also topic, build, release, tester                                                           | same                                             | Computed. At 3,000 runs a plain search is enough [Est]                                                                                                                                                                                                                                                              |
| Group by urgency with totals, first 5 rows per group, more on request; group by topic with totals per release | `runs/groups`                                    | Computed with the shared rule. One request for the first screen                                                                                                                                                                                                                                                     |
| Date of the last result, sort by it                                                                           | `RunDTO` (list)                                  | **Stored:** `test_runs.last_result_at`, written with each result, also by Undo, bulk and import, and worked out again when cases are removed. **Old runs need a backfill** from the stored results in the migration. It can be computed, but sorting 3,000 runs over all their results is slow [Est, measure first] |
| Last result id with each case; save sends `lastResultId`, answer 409 `RESULT_CHANGED` with the newer result   | `PUT run-cases/:runCaseId/result`                | Computed inside the save, with a lock on the run case. No new column                                                                                                                                                                                                                                                |
| Send the same save twice without a second entry (queue)                                                       | same                                             | **Stored:** `run_case_results.client_key`, unique, may be empty                                                                                                                                                                                                                                                     |
| Bulk: `scope: untested / all`, answer with set and skipped, NG text                                           | `runs/:runId/results/bulk`                       | No column. Undo: `batch_key` on the result, or the ids in the answer (recommended, no column)                                                                                                                                                                                                                       |
| NG needs a text                                                                                               | single and bulk save                             | Rule in `packages/shared`                                                                                                                                                                                                                                                                                           |
| One tester rule; a tester may only clear his own run                                                          | assign, `PATCH runs/:id`, new, re-run, duplicate | New route `POST runs/:runId/hand-back`. Message to the lead                                                                                                                                                                                                                                                         |
| Which step a picture belongs to; the frame around a difference                                                | evidence                                         | Step: as planned with the approved F2. Frame: small JSON on the attachment, optional                                                                                                                                                                                                                                |
| Limits (5 rows, 7 days, 10 s Undo, 15 s retry)                                                                | `GET /options`                                   | Env values with these defaults (owner's rule: no hard coding)                                                                                                                                                                                                                                                       |

Two small columns and two indexes in total. One backfill (`last_result_at`), no existing data is changed.

## 8. Where today's information went

| Today                                                   | New place                                                                                                                           |
| ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| List: run code, scenario, build, plan number            | On the row; cut text has a tooltip                                                                                                  |
| List: plan title, plan status, typed tested date, suite | Columns under "มุมมอง"; plan title also in the tooltip of the number                                                                |
| List: judgement                                         | State column: "รอตัดสินผล", "PASS", "PASS w/ cond.", "NOT PASS"                                                                     |
| List: pass rate                                         | Under the bar; at 1280 in its tooltip or as a column                                                                                |
| List: CSV, columns, row height                          | "มุมมอง"                                                                                                                            |
| List: grouped pages of 25                               | Groups load on their own; pages only without grouping                                                                               |
| Run head: suite, tested date, re-run of, report doc no. | The link "รายละเอียดรอบ" beside the title (ⓘ stays the page help); "ทดสอบซ้ำจาก RUN-3" also stands as a small link beside the title |
| Run head: Log time                                      | Time panel; also "หยุดเวลาทั้งหมด"                                                                                                  |
| Run head: Excel, JUnit, Add cases, Re-run, Duplicate    | "เพิ่มเติม". Report and Edit stay visible                                                                                           |
| Summary, environment and defects cards                  | Two-line strip; the whole content in the left panels                                                                                |
| Functions of the unit                                   | Unit panel, last row                                                                                                                |
| Remaining estimate                                      | Time button; at 1280 in the panel                                                                                                   |
| Case: tags, author                                      | Focus view, and a click on the case code in the normal view. The author also stands in the normal view at 1440                      |
| Case: result, note, evidence below the steps            | Same place; beside the steps in focus view                                                                                          |
| Case tabs History, Defects, Other runs, Comments        | Same; in focus view Defects and Comments are under "เพิ่มเติม"                                                                      |
| Save bar: timer, waiting time, reset, set time          | Pause button and time in the bar; a click on the time opens waiting, reset and set time                                             |

### Compared with the approved pictures

Checked against `docs/mockups/approved-queue/` and the four texts of `options/run-messages.png`.

| Approved              | Kept                                                                                                                        | Changed, and why                                                                                                                                                                                                                                                                                                                                         |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run page v5           | Stacked steps, list 40 / case 60, one line of case facts, precondition with the reference picture, all buttons of the steps | Three cards become two lines, results move into the fixed bar: the work started at y = 553. The picture of the current step is small; a click or V enlarges it, and "รูป: เล็ก / ใหญ่" moves into the "มุมมอง" of the case                                                                                                                               |
| Focus view v7         | F and Esc, list with fold button, position with J and K, bar with six results, Enter in the step text                       | Steps are stacked rows instead of a table, and the result fields stand beside them instead of below: one set of parts for both views, and all is seen without scrolling. The environment line is always there. **Results per kind, pass rate and judgement are not in the head**: they open with a click on the progress, or with Esc in the normal view |
| Compare window F2     | Three views, zoom, frame, judging with 1 / 2 / 3, text for NG, pictures go to the defect                                    | Drawn shorter: several reference pictures (light, dark), "Remove" and the line of other attached files stay as approved, but are not in this picture                                                                                                                                                                                                     |
| Environment A27       | Groups Unit, Adapter, Phone, pinned values, copy, "+ N"                                                                     | It opens in the left panel instead of above the work, so the case does not move. Three values instead of four, because the unit button already says the model                                                                                                                                                                                            |
| Texts C3, C4, M13, M4 | The wording                                                                                                                 | C3: no separate "เลือกผลอื่น", the six results are beside it. C4: names the case, and says which result is used. M13: adds why, and that testing can go on. M4: two choices with the effect written out and the text field, instead of two buttons                                                                                                       |

## 9. Size by steps

Each step stands alone and can be used at once. Sizes are estimates: S = one small change with tests, M = several files in web and API, L = more than one work round.

| Step | What                                                                                                          | Web | API | Database       | Size |
| ---- | ------------------------------------------------------------------------------------------------------------- | --- | --- | -------------- | ---- |
| 1    | Safe saving: queue, drafts per person, physical keys, Enter without result, suggestion in the button, NG text | Yes | Yes | client_key     | M    |
| 2    | Conflict check, latest result on opening, bulk only untested, Undo                                            | Yes | Yes | No             | M    |
| 3    | One tester rule, hand back, re-run and edit forms                                                             | Yes | Yes | No             | S-M  |
| 4    | Run page frame: strip, left panels, position, bar, stacked steps, page without empty scroll                   | Yes | No  | No             | L    |
| 5    | Focus view and phone (same parts)                                                                             | Yes | No  | No             | M    |
| 6    | List: filters, search, counts, urgency and topic grouping, two-line rows, action column                       | Yes | Yes | last_result_at | L    |
| 7    | Pictures per step and compare window                                                                          | Yes | Yes | as planned     | M-L  |

Order: 1 and 2 first, because they stop lost results before the pilot (2027-01-04). They do not need the new layout. Then 6 or 4; the list shares the release choice and the assign dialog with the Team page, so build those parts once.

## 10. Open questions for the owner

1. **What should the list show first: urgency or topics?** Recommended: urgency, because it answers "what must I do now" without a click. The topic view is one click away and TMT remembers your last choice. The other way round is a one-word change.
2. **Are 7 days right for "ใกล้ครบกำหนด"?** Recommended: 7. It can be changed in the settings of the server later.
3. **How should a GUI case itself look (C17)?** The compare window is ready to judge; the page behind it waits for your own layout. Recommended: approve the window now and draw the page after your layout arrives.
4. **NG results from imports (JUnit, Excel) without a text:** Recommended: accept them and mark the case "ยังไม่มีข้อความ", because refusing would block a whole import.
