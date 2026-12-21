# Product catalog mockups v4: design review (2026-12-21)

Read-only review of the 14 screens (UX, flow, roles, design system and responsive, WCAG 2.2 AA). 109 raw findings from five reviewers were merged into 72, and each was checked again by a second reviewer who tried to refute it. No mockup or code was changed. Waiting for the owner's approval of the fixes.

Critical here uses the owner's definition, "must be fixed before development". The second check rated these four Major, because none forces a rework of the planned tables and nothing wrong is stored before Save or approval; they are listed as Critical because the first build rounds cannot start correctly without a decision on them.

## Critical (4)

### M-01 An on/off switch is used for On, Off and Not recorded, and Off is never drawn

- Screens: v4-6, v4-14 (page behind the dialog)
- Evidence: The switches show 'เปิด', 'บางคลาส', 'บางตลาด' and 'ยังไม่บันทึก'; no switch shows Off, although the plan says no row is 'Not recorded, never Off'. Nothing shows how to record Off from Not recorded, how to go back to Not recorded (the API has no clear operation either), or what a press on a half-way whole-model switch does. The app's Switch has two states only. The per-class version 'ตั้งแต่ 1.1.8' is plain text, 54 x 15 px, 2 px under a 34 x 20 px switch, and only a footnote says it can be pressed. Critical because, built as drawn, one press stores a false Off or On in data shared by every project without approval, and fixing it changes the control and the API. [merged: flow-06, system-tristate-switch, a11y-05, a11y-04]
- Principle: Control must match the possible values; WCAG 4.1.2 Name, Role, Value; WCAG 2.5.8 Target Size
- Impact: Server team: can record Off that nobody decided, or overwrite all classes, and cannot undo it after saving. Every reader of v4-1 and v4-7 then sees a false fact.
- Fix: Make the table read-only and add 'แก้ไข' per feature. It opens one panel with one line per class: On from version / Off / Not recorded, plus market. Whole model becomes an action 'ตั้งค่าทุกคลาส' in that panel. Show the effect before saving. Add a clear operation to PUT /catalog/server-enablements. Draw Off, Not recorded and classes with different versions.
- New picture needed: yes
- Second check (partly): Facts hold: 20 switches on v4-6 (17 on, 2 half-way, 1 not recorded). None shows Off, the version text is 54 px wide, and the app Switch has two states. Too high as critical: one press does not store anything. The bar 'ยังไม่บันทึก 1 รายการ' shows before and after, and 'ไม่บันทึก' discards the edit. The tables already hold On, Off and no row, so only this one control and a clear value in PUT /catalog/server-enablements change, in round 6. Correct the evidence to 'after Save'.

### M-02 The run form cannot tell new firmware from a wrong record or a typing mistake

- Screens: v4-10, v4-9
- Evidence: The second state on v4-10 covers only a class without IDs: 'ยังไม่มีคลาสไหนใช้เลขชุดนี้ และ ACU60X ยังไม่มีเลข'. Nothing is drawn for typed IDs that differ from the IDs the class already has. Plan section 8 says the run creates 'a proposal' without saying which kind, and Edit first can change IDs, label and date but not the kind. The import (v4-11) does ask this question. Critical because approving such a proposal closes the old period and writes a firmware change that never happened. [merged: flow-01]
- Principle: Error prevention; the same question asked the same way everywhere
- Impact: Tester: a misread ID or a wrong record goes in as new firmware. Lead: approves false history, which is the problem this feature should solve.
- Fix: Draw the third state: recorded against typed IDs with the differing one marked, and the choices 'เครื่องนี้เปลี่ยนเฟิร์มแวร์', 'เลขที่บันทึกไว้ผิด' and 'พิมพ์ผิด'. The first two create the matching proposal kind; the third returns to the field. Let the approver change the kind in 'แก้ก่อน…'.
- New picture needed: yes
- Second check (partly): The gap is real: v4-10 draws only a class with no IDs, and plan section 8 never says which kind the run proposal gets, or that the approver can change the kind. Critical is too high. The data model already has both kinds (new_configuration, id_correction), nothing is written before approval, and Edit first or Reject handles a typing mistake. The approver also sees old and new IDs. No data model rework follows and it belongs to round 7. Draw the third state and let the approver change the kind.

### M-03 The pictures show Thai names, short names and icons that the planned tables cannot store

- Screens: v4-1, v4-2, v4-6, v4-7, v4-13, v4-14
- Evidence: v4-2, v4-7 and v4-13 in Thai show 'Eco ประหยัดพลังงาน' and 'Soft airflow ลมนุ่มสบาย'. Server features read 'ดูการใช้พลังงาน' on v4-6 but 'พลังงาน' on v4-1, and v4-14 gives each feature its own icon while its form has one name field. In the plan catalog_functions and catalog_server_features have a single name, and these are names users type, not i18n text. Critical by definition only (the drawing needs other columns and other dialogs); it is a quick decision while no table exists. [merged: ux-08]
- Principle: Match between the design and the data model; consistency
- Impact: Thai readers would get names in one language only, unlike the approved picture. A name added in the dialog appears in one language to everyone.
- Fix: Owner decides before round 3. Recommended: add an optional Thai name (and an optional short name) to both tables, the dialogs and the import, and use one generic server icon for features users add. Otherwise redraw with one stored name in both languages.
- New picture needed: yes
- Second check (partly): True: catalog_functions and catalog_server_features have one name column, while Thai screens show 'Eco ประหยัดพลังงาน', and v4-1 says 'พลังงาน' where v4-6 says 'ดูการใช้พลังงาน'. The English v4-1 also shortens to 'Energy' and 'Service'. Not critical: no table exists, the fix is an optional column or the app's text file for the starting names, and no flow changes. It needs an owner decision before round 3.

### M-04 No visible way to add, edit or retire a model, or to edit a spec by hand

- Screens: v4-1, v4-2, v4-3, v4-5, v4-12
- Evidence: The only action on v4-1 is 'นำเข้าจาก Excel'. The plan builds add, edit and retire in round 1 and the import in round 3. The '...' button on the model page is never opened. Editing a declared spec, setting 'รอเฟิร์มแวร์ของเครื่อง' and restoring a retired model have no control either. Plan section 9 does not list these as not drawn. Other TMT lists have a '+ New ...' button at this place. [merged: ux-02, flow-13, roles-06, system-add-model-missing]
- Principle: Every task needs a visible trigger; no blank first screen
- Impact: Lead, manager, admin: after round 1 they open an empty list with nothing to press. The developer has to invent the main form.
- Fix: Before round 1: add 'เพิ่มรุ่น' beside Import, draw the model form (code, markets, gen, market status, classes), the Add class form, the empty list for an editor and for a reader, and the open '...' menu (edit details, retire/restore, delete if unused). Before rounds 3 and 8: 'แก้สเปค' and 'รอเฟิร์มแวร์ของเครื่อง' in the opened row of v4-2.
- New picture needed: yes
- Second check (confirmed): v4-1 has only 'นำเข้าจาก Excel', and the '...' menu is never opened. Plan round 1 needs add, edit and retire while the import comes in round 3, and section 9 names only 'button Import' and does not list the model form as not drawn. Editing a spec and setting 'รอเฟิร์มแวร์ของเครื่อง' also have routes but no control. Test runs and Defects do have a New button in this place.

## Major (26)

### M-05 The first import, with a size to choose for every model, is not drawn

- Screens: v4-11
- Evidence: The workbook has no size column, so every model without a reference class needs a size picked or typed (plan 7.2). The picture is a later import with 'ยังต้องเลือกอีก 1 ค่า'. 'คลาส 42 ที่คุณกรอก ไม่มีในรายการขนาด' shows that a size was typed somewhere, but no field is drawn. 'เปลี่ยนคลาสอ้างอิง' sits under a table of many models without naming one. The step row, the choose-file step and the result page are missing although the plan reuses the step layout of the existing import. The rule is decided in the plan; the layout for about 50 models is not. [merged: ux-03, flow-08, system-import-steps]
- Principle: Design the main path first; visibility of progress
- Impact: Lead or admin: the import that fills the whole catalog cannot be finished from this design.
- Fix: Draw it with the steps Upload, Check, Done: one row per model with its IDs from the file, a size select, 'ยังไม่ใส่เลข', fill for several rows, 'เลือกแล้ว x จาก y' and a filter for open rows. Move 'เปลี่ยนคลาสอ้างอิง' to the row of its model. Draw the upload step with past imports, and the result.
- New picture needed: yes
- Second check (confirmed): v4-11 is a later import with one open choice. No size field is drawn, although the warning 'คลาส 42 ที่คุณกรอก' needs one. 'เปลี่ยนคลาสอ้างอิง' names no model. Section 9 lists only past imports as not drawn; upload, size choice and result are missing from that list. Correction: the plan also allows leaving the IDs out, so an import could finish without sizes, but then no IDs are stored.

### M-06 The ID conflict options hide their effect and the reason that a correction needs

- Screens: v4-11
- Evidence: The two file options differ only by 'เฟิร์มแวร์ใหม่ ตั้งแต่' and 'แก้เลขที่บันทึกผิด'. By the plan, new firmware sets the outdoor IDs to Not recorded, and a correction needs a reason; the screen shows neither. The date field sits inside an unselected radio option. The page says 'ยังไม่บันทึกจนกว่าจะกดยืนยัน', but it is not clear whether 'เพิ่มขนาด 42' and 'เปลี่ยนเป็นยังไม่ทราบ' act at once, and they have no undo. [merged: flow-09, a11y-10 (v4-11 part), flow-18 (import part)]
- Principle: Show the effect before the decision; honest feedback
- Impact: Lead: ACW18H, complete today, silently becomes incomplete and Compare can no longer cover it.
- Fix: Open a detail line under the chosen option: for new firmware the date 'ใช้ตั้งแต่วันที่' and the outdoor IDs that become Not recorded; for a correction the reason, affected runs and other classes with the same record. Keep fields outside the radio label. Treat Add size and Set to not known as pending choices with undo, saved by Confirm.
- New picture needed: yes
- Second check (confirmed): The two SW-4191 options differ only by a few words. Plan 7.2 settles that new firmware resets the outdoor IDs to Not recorded and a correction keeps them, and 3.6 requires a reason, but the screen shows neither. ACW18H is complete on v4-1, so the effect is real. Weaker part: the page says nothing is saved until confirm, so the warning links are pending choices for 'เปลี่ยนเป็นยังไม่ทราบ'. Only undo and 'เพิ่มขนาด 42' stay unclear.

### M-07 The market control is labelled as a view but also changes what is edited

- Screens: v4-6
- Evidence: 'ดูตามตลาด' reads as a filter, but the hint says 'เลือกตลาดด้านบนเพื่อกำหนดค่าเฉพาะตลาดนั้น'. Each row also has its own 'ตลาด' select, and the version can be set per row and per class. The state with MK-B or MK-C chosen is not drawn. The English hint says 'set or remove an exception'; the Thai one does not mention removing. [merged: ux-06, flow-07]
- Principle: Avoid hidden modes; error prevention
- Impact: Server team: someone who filters to look at MK-C can write an exception for MK-C without noticing, and no approval catches it. A developer cannot tell which control wins.
- Fix: Keep the top control as a pure filter. Set the market only in the edit panel of M-01, with 'ลบค่าเฉพาะตลาดนี้' to remove an exception. Draw the page filtered to MK-C and a feature with an exception. Make the Thai and English hints say the same.
- New picture needed: yes
- Second check (confirmed): The label 'ดูตามตลาด' / 'View market' and the hint 'เลือกตลาดด้านบนเพื่อกำหนดค่าเฉพาะตลาดนั้น' contradict each other, each row has a second market select, and no picture shows MK-B or MK-C chosen. The Thai hint does not mention removing an exception; the English one does. The plan does not settle which control wins. Solve it together with M-01.

### M-08 One column per class: the server table is full with four classes

- Screens: v4-6
- Evidence: Fixed widths: Feature 178 px, saved value 252 px, about 86 px per class, plus version and market. At 1366 the market select has 52 px for text that needs 105 px; at 1280 it has 20 px and the reason field almost disappears. The plan expects a few hundred classes for about 50 models, so more than four classes in one model must be expected. [merged: system-server-table-growth]
- Principle: Design for real data; responsive behaviour
- Impact: Server team: cannot edit on a 1280 px PC, or for a model with six or more classes.
- Fix: The read table plus edit panel of M-01 solves this: one row per feature with a summary such as '2/4', and one line per class in the panel. Draw it with 8 classes at 1280.
- New picture needed: yes
- Second check (confirmed): Measured again: with the page made fluid, the market select has 20 px for 105 px of text at 1280 (English), the reason field shrinks to 22 px, and the table runs 59 px past the edge. At 1366 the select has 36 px in the drawing's own layout and about 52 px with the app's padding. At 1920 there is room for more classes, so the limit is mainly for laptop-width PCs. It overlaps M-01, so fix both in one redraw.

### M-09 The server team has no page to work across models

- Screens: v4-6, v4-7, v4-14
- Evidence: Editing exists only on the tab 'ฟีเจอร์ฝั่งเซิร์ฟเวอร์' of one model. The overview of all models is on v4-7, read only, under the name 'การรองรับฟังก์ชัน'. On v4-1 both ACU**X and ACU**XH read 'จะเปิดใน 1.1.8', so one app version means repeating list, model, tab, edit, save. 'จัดการรายการฟีเจอร์' says 'รายการเดียวใช้กับทุกรุ่น' but is reached only inside a model. [merged: ux-07, roles-03]
- Principle: Efficiency of use; navigation that matches the task
- Impact: Server team: for each app version they repeat the same visit for every model and do not guess that their overview is under Function support.
- Fix: On v4-7, let a server cell open the edit panel of M-01 for that model, add 'จัดการรายการฟีเจอร์' in the server column group, and add a filter for differences from the server. Draw v4-7 as the server team sees it, before round 6.
- New picture needed: yes
- Second check (confirmed): Editing exists only inside one model, and v4-7 shows server values as 'ทีม Server เป็นผู้กำหนด' with no action. The PUT route takes a list of changes, so a cross-model edit needs no data change. The weight rests on about 50 models per app version. It can be added later without rework, so settle it before round 6, not before round 1.

### M-11 Catalog pages are drawn inside a project, but the app shows no project on system-wide pages

- Screens: v4-1 to v4-9, v4-11, v4-12, v4-14
- Evidence: All screens show the switcher set to DEMO, the project menu and the test case search. The plan puts /catalog outside projects like /stands, where the app today shows only Workspace, no project and no search (navSections in nav-config.ts). v4-6 and v4-14 show Demo Server inside DEMO, but an account with only the server flag has no project; projects-page.tsx tells it 'You are not a member of any project yet'. The plan says only that Products appears inside and outside a project. [merged: system-shell-context, roles-02]
- Principle: Consistency; user control (keep your place)
- Impact: Tester and lead: opening AC models from a run loses the project menu, and 'ใช้ 8 เครื่องในแผนการทดสอบ' has no current project. Server team and viewers without a project land on an empty page.
- Fix: Decide one rule and redraw the shell once. Recommended: keep the last opened project on /catalog and /stands. Also draw the shell for an account without a project: Products first, no project search, start page AC models or Function support. Use that shell on v4-6 and v4-14.
- New picture needed: yes
- Second check (partly): The main point holds: outside a project navSections returns only Workspace and GlobalSearch is empty, while every screen shows DEMO and the full project menu. An account without a project gets 'You are not a member of any project yet'. Correction: the project switcher does stay on /stands and reads 'Select project'; it is the project menu and the search that disappear.

### M-12 No screen to maintain functions, function groups and sizes

- Screens: All (v4-2, v4-3, v4-11)
- Evidence: Server features have a dialog (v4-14) and app versions a button (v4-4). The plan also has editable lists for functions and sizes. The only trace on the screens is 'เพิ่มขนาด 42' in an import warning. Plan section 9 does not list them as not drawn. [merged: ux-09]
- Principle: Completeness; user control
- Impact: Lead: after an import with a wrong or duplicate function header there is no place to correct it, and a missing size blocks 'เพิ่มคลาส'.
- Fix: Add one 'จัดการรายการ' entry on v4-1 with functions and sizes, using the layout of v4-14. Offer 'เพิ่มขนาด' inside the Add class dialog.
- New picture needed: yes
- Second check (confirmed): The plan has PATCH /catalog/functions and POST/DELETE /catalog/sizes, but no screen in section 9 and no entry in its not-drawn list. It matters early: the size list is needed by 'เพิ่มคลาส' in round 1, before the import exists. The import handles new and 'same as' function headers, so only later repair of functions is missing.

### M-13 The matrix marks do not separate the answers people look for

- Screens: v4-7
- Evidence: 'ตรงสเปคทุกคลาส' and 'ตรงสเปคบางคลาส' have the same green fill; the only difference is a thin circle around the tick. Every green cell drawn is the 'some classes' one. ACU**X shows a row of green ticks although class 60 has no IDs. 'Confirmed not supported' uses the same tick on grey, with the spec icon at 50% opacity (2.18 to 2.49:1, 3:1 needed). The legend explains it by colour: 'สีเทา: ยืนยันแล้วว่าไม่รองรับ'. The server columns already use '2/4'. [merged: ux-04, a11y-01]
- Principle: WCAG 1.4.1 Use of Color, 1.4.11 Non-text Contrast; plan criterion 18
- Impact: Manager and executive: read green as fully tested, and a tick as 'the unit has it' when it does not.
- Fix: Use solid green for all classes only. Show some classes as a neutral chip with 'n/m'. Give 'confirmed not supported' its own mark (ban icon with a tick) at full contrast. Remove the opacity and reword the legend without colour names.
- New picture needed: yes
- Second check (confirmed): All green cells drawn on v4-7 are the 'some classes' mark with the same fill as 'all classes'. The spec icon has opacity 0.5, and the legend says 'สีเทา: ยืนยันแล้วว่าไม่รองรับ'. A note under the legend and the cell popup do explain it, but only after reading or hovering.

### M-14 The key to the matrix icons is far below the table and scrolls away

- Screens: v4-7
- Evidence: 156 cells hold two unlabelled icons each. The key has 4 spec, 7 test and 6 server entries and starts at y=726 of 900 px with 12 rows. About 50 models at 36 px make the table about 1,800 px high. No fixed header is stated. With 'ผลทดสอบ' chosen the spec icon still fills every cell, so the switch does not simplify anything. [merged: ux-05, system-matrix-long-list, flow-19 (v4-7 legend part)]
- Principle: Recognition rather than recall; proximity
- Impact: New tester, viewer, executive: must scroll down and back to read a cell, and lose the function names on the way.
- Fix: Put the key above the table as one line with 'ความหมายของไอคอน' for the rest. Keep the header row and the model column fixed. In results view show one mark per cell, with the spec in the details. Draw the middle of a 50-row list.
- New picture needed: yes
- Second check (partly): Measured: the key starts at about y=726, there are 156 function cells of icons only, and no fixed header or model column is stated for about 50 rows. One part of the fix conflicts with the brief: 'Not verified' must show the spec beside it, so the spec icon cannot disappear from those cells in results view. Drop it only where a result exists, or keep it. The server key has 7 entries, counting 'ยังไม่บันทึก'.

### M-15 The matrix is two separate tables: rows match only by eye, and it does not fit 1366 or 1280

- Screens: v4-7
- Evidence: The table 'จากเซิร์ฟเวอร์' has no model column; its row '1.1.8 | 2/4 | MK-B | 1.1.8' belongs to ACU**X only because both rows start at the same height. The two cards need about 1,128 px; there are 1,070 px at 1366 and 984 px at 1280, so the last server column runs 57 and 143 px past the edge. No scroll or fixed column is drawn. [merged: a11y-02, system-matrix-width]
- Principle: WCAG 1.3.1 Info and Relationships; responsive behaviour
- Impact: Lead on a common lab PC: does not see the server features or loses the model name. Screen reader user: hears values without a model.
- Fix: One table in one scroll area with a fixed model column and two labelled column groups, 'ฟังก์ชันของเครื่อง' and 'จากเซิร์ฟเวอร์', with a clear divider and the existing ScrollEdges. Draw it at 1280.
- New picture needed: yes
- Second check (confirmed): The HTML has two separate tables in a grid of 830 + 12 + 286 = 1,128 px. The second table has no model column. The app's content area is 1,070 px at 1366 and 984 px at 1280, so the server columns do not fit. The plan names ScrollEdges but does not settle one or two tables.

### M-16 What a matrix cell does is not decided, and its details exist only on hover

- Screens: v4-7
- Evidence: 156 function cells and 48 server cells; no function cell shows a word. Class results and run codes ('คลาส 35 ต่างจากสเปค RUN-11') appear only in the dark tooltip, which covers 24 other cells. The 16 server cells with a value, for example '2/4', have no explanation. Neither the plan nor the picture says what a press does. A function can be found only by knowing its group. [merged: a11y-03, flow-19 (v4-7 cell part)]
- Principle: WCAG 2.1.1 Keyboard, 1.4.13 Content on Hover or Focus; recognition over recall
- Impact: Keyboard, touch and screen reader users cannot learn which class failed. Everyone lacks a way from the problem cell to the model.
- Fix: Write in plan section 9: each cell has a full hidden text; the matrix is one Tab stop with arrow keys; hover or focus shows the panel; press or Enter keeps it open with links to the run and to that function on the model page; Esc closes. Server cells open the panel of M-01 (read only for others). Add a function search. Draw the open panel once.
- New picture needed: yes
- Second check (confirmed): Neither plan section 9 nor the picture says what a press on a cell does, and there is no link from the problem cell to the model. Class results and run codes exist only in the hover panel, which covers 24 other cells (counted). The key does explain the form of the server chips, but not which classes '2/4' or which test the warning means.

### M-17 At 1366 and 1280 the most useful columns are pushed out

- Screens: v4-1, v4-3, v4-12
- Evidence: v4-1 EN needs 1,082 px at the drawn cell padding against 984 px at 1280, so 'Needs attention' leaves the card; with the app's normal 16 px padding it needs 1,180 px and does not fit at 1440 either (1,144). v4-3 at 1280: the source text needs 269 px in 150. v4-12 at 1280: 'Reason or source' shrinks to 74 px and the page grows from 1,097 to 1,461 px. [merged: system-narrow-tables]
- Principle: Responsive content priority
- Impact: Lead on a 1280 px PC: misses the column that says what to do, and cannot read why a value changed.
- Fix: Write a column rule per table and draw it at 1280. v4-1: attention second, market under the model code, server features as a count. v4-3: let the source wrap. v4-12: Final / Develop under the IDs and at least 180 px for the reason.
- New picture needed: yes
- Second check (partly): Measured: v4-1 EN needs 1,082 px as drawn against 984 at 1280. On v4-12 the fixed columns take 908 px and leave about 74 for the reason. Correction: the app's Table already scrolls sideways with a faded edge, so columns are reachable, not lost. The v4-3 source column is about 136 px wide including padding. Still major, because 'ต้องดูแล' sits last and does not fit at 1440 with the app's normal padding.

### M-18 Filters look and work differently from every other TMT list

- Screens: v4-1, v4-4, v4-7, v4-9, v4-12
- Evidence: The screens show permanent dropdowns ('ตลาด: ทั้งหมด', 'สถานะในตลาด: ทั้งหมด') outside the card. Test runs, Devices and Defects use one bar in the card: search, quick views, '+ Filter', chips and Clear all; quick-views.tsx says 'one filter pattern on every list'. The plan says FilterBar and QuickViews are reused, so plan and pictures disagree. The planned function + path, gen and retired filters are missing on v4-1. [merged: system-filter-pattern, flow-19 (v4-1 missing filters part)]
- Principle: Consistency and standards
- Impact: All roles: learn a second way to filter, with no Clear all.
- Fix: Redraw v4-1 with the real FilterBar in the card. Use the same bar on v4-4 and v4-7, and QuickViews for Waiting / Decided on v4-9 and the types on v4-12. Put function + path, gen and Retired in '+ Filter'.
- New picture needed: yes
- Second check (confirmed): quick-views.tsx states one filter pattern on every list, and the Devices, Defects and Test runs pages put FilterBar inside the card. The pictures show fixed dropdowns outside it. The plan already says FilterBar and QuickViews are reused, but criterion 20 compares each page with the picture, so the two contradict. Function + path, gen and retired filters are missing on v4-1. Redraw v4-1; a written rule is enough for the others.

### M-20 The app plan board fills with released versions and pushes the plan aside

- Screens: v4-4
- Evidence: Five columns use the full 1,144 px at 1440; at 1280 the English version is already 23 px too wide. 1.1.6 and 1.1.7 stay in the first two columns and each release adds one. 'ยังไม่ระบุ', the work still to decide, is last. With about 50 models a column of supported cards gets very long. No overflow or collapse is drawn. [merged: ux-11, system-app-board-growth]
- Principle: Visual hierarchy; progressive disclosure
- Impact: Manager and executive: after a few releases they scroll sideways past history to see the plan.
- Fix: Fold released versions into one 'รองรับแล้ว' column with the version on each card. Start at the next version, keep 'ยังไม่ระบุ' in view, use a minimum column width of about 210 px with scrolling inside the board, and 'แสดงทั้งหมด' for long columns. Draw it with 7 versions and 50 models.
- New picture needed: yes
- Second check (confirmed): The five columns fill the whole content width at 1440, and the English board overflows at 1280 (39 px in the drawing's layout, about 23 px with the app's padding). No rule for more versions or long columns exists in the plan. One correction: the place of 'ยังไม่ระบุ' under the last column is decided in plan 4.2, so moving it is a change to the plan, not a missing decision.

### M-21 The moment an app version is released is not drawn

- Screens: v4-4, v4-5
- Evidence: By plan 4.2, models planned for 1.1.8 stay planned after its release with the flag 'Version is out, confirm support'. The flag, the confirm action and a version holding both supported and planned models are not drawn. Supported cards have no button, so a wrong 'รองรับแล้ว' cannot be corrected on the board. [merged: flow-12]
- Principle: Complete the life cycle of an object
- Impact: Lead: reaches this state on the target date in the example, 20 ม.ค. 2027, and cannot close the plan here.
- Fix: Draw 1.1.8 after release: a flagged column with 'ยืนยันว่ารองรับแล้ว' per card and for the column, and a move action for models that missed it. Add a small '...' on supported cards.
- New picture needed: yes
- Second check (partly): Plan 4.2 decides the flag 'Version is out, confirm support', but no screen draws it and the not-drawn list omits it. Correction: a wrong status can still be changed from the model page (v4-5 'เปลี่ยนแผนของแอป'); only the board lacks it. Needed before round 5.

### M-22 The decision 'unit bug or spec wrong' works in two ways and has no exit for a wrong test

- Screens: v4-2, v4-9
- Evidence: v4-2 has a preselected radio 'เครื่องทำงานผิด' with 'สร้างข้อบกพร่อง' inside the option; the action for 'สเปคผิด' is not drawn. v4-9 has two plain buttons, 'เครื่องทำงานผิด' and 'สเปคผิด', without the '...' that 'ไม่อนุมัติ...' has. Only v4-2 warns that ACU25X works and 'จึงจะต่างจากสเปคแทน'. If the spec is 'ไม่รองรับ' but the function works, the new spec could be Read/Write or Read only, and no choice is shown. A lead may withdraw a wrong result (plan section 6), but there is no control. [merged: ux-12, flow-05, a11y-10 (v4-2 part)]
- Principle: Consistency; confirm changes with wide effect
- Impact: Lead or manager: one press on v4-9 can change the spec of a whole model without the warning. A tester's mistake forces a false defect or a false spec.
- Fix: One decision panel for both screens, nothing preselected: unit bug (create, link, or note only), spec is wrong (choose the new value, list the classes that will then differ), test was wrong (withdraw with a reason). One confirm button below the options, named after the choice. On v4-9 the closed card shows only 'ตรวจ'.
- New picture needed: yes
- Second check (confirmed): v4-2 has a preselected radio and no drawn action for 'สเปคผิด'; v4-9 has two direct buttons. The new spec value is not asked when the spec was 'ไม่รองรับ' but the function works, and the withdraw route has no control. Correction: v4-9 does say 'ใช้ได้บน ACU25X (RUN-13)' and that the spec of every class changes. It only leaves out that ACU25X would then differ.

### M-24 What counts as covered is undefined when the lead changes the ticks

- Screens: v4-8
- Evidence: The text 'ใช้ผลจาก ACU25XH แทนได้' assumes the suggested unit is ticked, but every checkbox is free ('คุณเป็นคนเลือก'). No state shows another unit ticked, or none in a group. '2 คลาส ต้องทดสอบเสมอ' has boxes that look removable. It is open whether changing 'จัดกลุ่มตาม' resets the ticks. The result is stored in test_plan_units.covers. [merged: flow-11]
- Principle: Feedback after each action
- Impact: Lead: can send a plan where a class counts as covered by a unit nobody will test.
- Fix: Rule: coverage follows the ticked units. Draw a group with another unit ticked and one with none, marked 'ยังไม่ครอบคลุม', with a count beside the main button. Allow unticking a class with missing IDs but show it the same way. Keep manual ticks when the grouping changes, or ask.
- New picture needed: yes
- Second check (confirmed): Rows say 'ใช้ผลจาก ... แทนได้' for the suggested unit while every box is free, and no state shows another unit or none ticked. The plan stores 'covers' in test_plan_units but gives no rule for changed ticks or for a change of grouping. Criterion 17 covers only classes with a missing ID.

### M-25 Most states of the unit tested on a run are not drawn

- Screens: v4-10, v4-13
- Evidence: v4-10 draws a known set and the form before sending. Decided in the plan but not drawn: picking from the list with the current set first, waiting, rejected with reason and a new reading, not confirmed after a copy or re-run, not recorded for old runs, and 'Read as EE-2261, corrected to EE-2216'. The last is a hard line of the brief and appears only as a promise on v4-9. None is in the not-drawn list of section 9. The form has no Cancel, and v4-13 is drawn only with 'ตรงกับชุดที่มีในระบบ'. [merged: flow-02, roles-07]
- Principle: Visibility of system status; define every state
- Impact: Tester: does not know whether results count or what to do after a rejection. Lead and auditor: two sets of IDs on a run without an explanation put the firmware in doubt again.
- Fix: Before round 7 draw one state sheet for this box with all these states and the action for each. Add Cancel to the form, and a note that results count after approval on v4-13. Add the states to section 9.
- New picture needed: yes
- Second check (confirmed): v4-10 draws only a known set and the form before sending. Waiting, rejected, unit not confirmed, not recorded and 'Read as ... corrected to ...' are described in plan sections 3.6, 8 and 10, but neither drawn nor in the not-drawn list. The form has no Cancel.

### M-26 A tester has no drawn way to propose, follow or withdraw a correction

- Screens: v4-3, v4-9, v4-10
- Evidence: v4-3 is drawn for the lead with 'แก้เลขที่ผิด' and 'ตรวจ'. v4-10 offers only 'เปิดหน้ารุ่น'. The propose dialog is on the plan's not-drawn list, but its starting point is not. Withdraw (own only) has no control on any screen. The visible decided rows on v4-9 show approved and unit bug, none rejected. [merged: flow-03, roles-05]
- Principle: Clear trigger; user control; help to recover
- Impact: Tester: the person who finds wrong IDs does not know where to report them or whether anything happened.
- Fix: Draw v4-3 and v4-9 as a tester: 'เสนอแก้เลข' instead of 'แก้เลขที่ผิด', a quick view 'ของฉัน' with 'ถอนคำขอ', and a rejected row with its reason. Add 'เสนอแก้เลข' beside 'เปิดหน้ารุ่น' on v4-10.
- New picture needed: yes
- Second check (partly): No tester view of v4-3 or v4-9 is drawn, and neither the starting point of a proposal nor Withdraw has a control or is on the not-drawn list. 'No way to follow' is too strong: testers have the Approvals menu, v4-9 has the 'ผู้เสนอ' filter, the proposer is notified (plan 10), and the run shows the reason of a rejection (plan 8). The propose dialog itself is already planned for a mockup in its round.

### M-27 'แก้เลขที่ผิด' does not say which set it corrects

- Screens: v4-3
- Evidence: In the opened class 35 the buttons stand directly below the old Develop row (SW-4119), and two sets are visible. The direct change from Develop to Final and the market status of one class have no control. Nothing shows that the actions are behind the chevron, also for class 60, which has no IDs. [merged: flow-04]
- Principle: Proximity of a control to its object
- Impact: Lead: can correct the old set when the current one was meant; a correction also moves runs and results.
- Fix: Put a row menu on every set with 'แก้เลขที่ผิด' and 'เปลี่ยนเป็น Final'. Keep one 'เพิ่มชุดใหม่' per class. For a class without IDs show 'บันทึกเลข' in the row. Give the class its own edit action for market status.
- New picture needed: yes
- Second check (partly): Confirmed on v4-3: 'แก้เลขที่ผิด' stands directly under the old Develop row and names no set, and changing Develop to Final has no control although the API has one. Wrong part: the market status of a class is shown on v4-5 ('คลาส 60 ... กำหนดเฉพาะคลาสนี้') in a card with 'แก้ไข', so drop that point.

### M-28 What an approver or the server team sees of a run outside their projects is not drawn, and the masking rule removes what they need

- Screens: v4-9, v4-2, v4-6, v4-12
- Evidence: The brief lets a lead or manager of any project approve. Plan section 5 and criterion 14 hide tester name, notes, links and defect key from people outside the run's project. v4-9 shows 'Demo Tester', the text 'ตัวเลขสองตัวสลับกันตอนกรอก พบใน RUN-10' and the filter 'ผู้เสนอ: ทั้งหมด'; v4-6 shows Demo Server the note 'คำขอบริการไปไม่ถึงเซิร์ฟเวอร์'. On v4-2 'สร้างข้อบกพร่อง' is not allowed for a lead outside DEMO. Whether the proposal reason is also hidden is not said. [merged: roles-01]
- Principle: Consistency between the approved rights and the picture; recognition
- Impact: Leads and managers of other projects decide without knowing what was found. The server team sees a difference without the cause. Copying the pictures would show data the plan protects.
- Fix: Ask the owner: may people who must act (admin, lead, manager; server team for server checks) see the proposer and the note, while project, plan and link stay hidden? Recommended: yes. Then change section 5 and draw one card on v4-9, the test row on v4-6 and one row on v4-12 as seen from outside.
- New picture needed: yes
- Second check (confirmed): Plan section 5 hides tester name, note and defect key from people outside the run's project on every route including proposals, while the brief lets a lead or manager of any project approve and all pictures show the full data. Whether the proposal's own reason is hidden is not stated. Open point 19 asks only about testers of other projects, not approvers or the server team, so an owner answer is needed before round 7.

### M-29 No catalog page is drawn for a Tester, Viewer or Developer

- Screens: v4-2, v4-3, v4-4, v4-5, v4-8, v4-9
- Evidence: All six screens use Demo Lead with 'เพิ่มคลาส', 'เลื่อน', 'อนุมัติ' and others. The only read-only treatment is for the server team. It is open what replaces the panel 'หัวหน้าทีมหรือผู้จัดการตัดสินใจ', whether 'ตรวจ' disappears, what a tester or viewer sees behind 'การอนุมัติ', and what a manager, who by default may not use the plan button, sees on v4-8. [merged: roles-04]
- Principle: Consistency with the app, which hides what a role cannot use; error prevention
- Impact: Testers and viewers, who mostly read: meet buttons that fail, or lose the status explanation when the panel is simply hidden.
- Fix: One rule: hide actions the person may not use, keep the status in words ('รอหัวหน้าทีมหรือผู้จัดการตัดสิน'), no locks or banner for viewers. Draw v4-2 or v4-3 as a viewer and v4-9 as a tester, and state in words that a manager sees v4-8 without the button.
- New picture needed: yes
- Second check (confirmed): All six screens use the lead account; testers are drawn only on the run screens v4-10 and v4-13. Rights are settled in plan section 5 and the app already hides forbidden actions, so one written rule covers most of it. What replaces the decision panel on v4-2 and what a tester sees on v4-9 is still open. Two pictures are enough.

### M-30 A result cannot be taken back after a wrong press

- Screens: v4-13
- Evidence: 'ฟังก์ชันที่ไม่ได้ทดสอบให้เว้นว่าง' but nothing shows how a pressed 'ใช้ได้' becomes empty again; the shared SegmentedControl always keeps one value. After saving, withdrawing needs the edit right, which testers do not have. It is also open whether the note is required and where the second note goes when App and Remote both differ. [merged: flow-14, system-result-control-clear (clear part)]
- Principle: Undo; error recovery
- Impact: Tester: with 74 results per run wrong presses are certain, and a stray 'ใช้ได้' becomes proof that a function works.
- Fix: A second press, or a small visible x, clears the result. Let the tester clear own saved results while the plan is open. State the note rule and draw one note line per path.
- New picture needed: yes
- Second check (confirmed): The page tells testers to leave untested functions empty but shows no way back to empty. The shared SegmentedControl ignores a second press by design (list-controls.tsx). Withdrawing needs the edit right, and the plan only says a tester may change a result, not clear it. The note rule and the case where both paths differ are also open.

### M-31 The run page picture leaves out the default state and the parts below

- Screens: v4-10
- Evidence: In run-header.tsx Environment is closed until the person opens it. v4-10 shows it open with the unit inside and draws no closed state. The cards for time and defects and the case list are missing; with the block open the first card ends at about y 620, so the case list starts near the bottom of 900 px. The Copy and Edit buttons do not fit today's header, which is one button. The plan names run-test-setup.tsx, which is a test helper. [merged: system-run-page-collapsed]
- Principle: Visibility of system status; consistency with the existing page
- Impact: Tester: by default does not see 'ยังไม่มีชุดนี้ในระบบ' or a waiting approval; when open, the case list used all day moves down.
- Fix: Draw the whole page at 1366 x 768 with Environment closed: one line with class, Final or Develop and the status, and an action only when needed. Show the order with the other cards and the case list. Correct the file name in the plan.
- New picture needed: yes
- Second check (confirmed): In run-header.tsx Environment starts closed (and is remembered per browser), and its header is one button, so Copy and Edit do not fit inside it. The time card, defects card and case list follow on the real page but are not drawn, and the 'Remaining estimate' figure is missing too. run-test-setup.tsx is a helper imported only by tests. Today's closed line already shows a shortened list of values, which can carry the new status.

### M-32 Leaving with unsaved work is not defined

- Screens: v4-6, v4-11, v4-13, v4-14
- Evidence: v4-11 has links away from the open preview: 'ดูผลทดสอบ', 'เปิดหน้ารุ่น', 'เปลี่ยนคลาสอ้างอิง'. v4-6 and v4-13 count unsaved items, but there is no rule for tabs, menu links or changing app version and market on v4-13. v4-14 opens over an unsaved change. The app already has features/runs/drafts.ts and unsaved-strip.tsx. [merged: flow-10]
- Principle: Do not lose the user's work
- Impact: Tester: can lose many results with one click. Lead: all import choices and the file.
- Fix: One written rule for all catalog editors: keep a draft and warn on leaving, as on runs. Open the import links in a new tab or side panel. Keep the unsaved bar visible while scrolling.
- New picture needed: no
- Second check (partly): No rule for unsaved work exists in the plan or pictures, and v4-11 puts links away from an unsaved preview, so the main point stands. The model given is not exact: runs keep a browser draft and show a strip inside the run page, but the app has no warning on leaving. So 'warn on leaving, as on runs' is new behaviour. One written rule is enough, no redraw.

### M-33 'ยังไม่บันทึก' means both 'not saved' and 'not recorded', and other terms differ from the app

- Screens: v4-6, v4-10, v4-11, v4-13, v4-14 (Thai); terms on v4-2, v4-7, v4-9
- Evidence: The v4-6 bar reads 'ยังไม่บันทึก 1 รายการ', then the chip 'ยังไม่บันทึก' → 'จะเปิดใน 1.1.8', then the button 'ไม่บันทึก'. English uses 'not saved', 'Not recorded' and 'Discard'. The app says 'ละทิ้ง' for Discard and 'ปฏิเสธ' for Reject; the screens say 'ไม่บันทึก' and 'ไม่อนุมัติ'. Not verified is 'ยังไม่ทดสอบ', but by plan 4.1 it also covers a function confirmed only on Develop firmware. [merged: ux-01, system-thai-terms]
- Principle: One term, one meaning; consistent terms
- Impact: Server team and testers: can read missing data as an unsaved edit, on the screen that exists to show the difference. A Develop-tested function reads as never tested.
- Fix: Fix before the i18n file: Not recorded 'ยังไม่มีข้อมูล'; unsaved 'แก้ไว้ 1 รายการ ยังไม่ได้กดบันทึก'; Discard 'ละทิ้ง'; Reject 'ปฏิเสธ'; Not verified 'ยังไม่ยืนยันผล', with Develop results named in the details.
- New picture needed: yes
- Second check (confirmed): On v4-6 'ยังไม่บันทึก 1 รายการ', the chip 'ยังไม่บันทึก' and the button 'ไม่บันทึก' stand in one bar with different meanings. The app uses 'ละทิ้ง' and 'ปฏิเสธ', and has no 'ไม่อนุมัติ'. 'ยังไม่ทดสอบ' is already the app's word for Untested, while the plan's Not verified also covers results on Develop. English has no such clash.

## Minor (29)

### M-10 First fill of app support and server features is one model at a time

- Screens: v4-1, v4-4, v4-6
- Evidence: The import never sets either value. v4-4 has one button per card ('กำหนด', 'วางแผน', 'เลื่อน') and one dialog per model; v4-6 edits one model. For about 45 models that is about 45 dialogs and 45 page visits. PUT for server features already accepts a list of changes. [merged: flow-15]
- Principle: Reduce repeated work; design for real list length
- Impact: Lead and server team: hours of clicking at the start, and again when an app version slips.
- Fix: Add selection of several models with the existing bulk bar: 'ตั้งแผนแอปให้ 12 รุ่น' and 'ตั้งฟีเจอร์ให้ 12 รุ่น'. Agree on it before rounds 5 and 6.
- New picture needed: yes
- Second check (partly): It is true that no bulk action is drawn and the import never sets these values. The effect is inflated. The fill happens once for about 50 models and is short per model. When an app version slips, the lead changes the version's target date once (plan 3.3), which moves the date of every model planned for it. PUT server-enablements already takes a list across classes, so bulk can be added later without rework. App support would need a list route.

### M-19 A second status chip style is introduced without saying which one wins

- Screens: All, clearest on v4-10
- Evidence: Drawn chips are 24 px high with a 7 px corner and always an icon. The app's StatusPill is 22 px, fully round, with colours from src/lib/status.ts. Colours differ too, for example warning #8a5200 on #fff4dc against #B45309 on #FFF4E6. v4-10 redraws the existing run status 'กำลังทดสอบ' in the new style. [merged: system-status-chip-system]
- Principle: Consistency; one source for status colours
- Impact: The same meaning looks different in two parts of the app, and the comparison with the mockup reports differences on every page without an answer.
- Fix: Decide once. Recommended: keep the round StatusPill with its icon slot, add the catalog tones to status.ts, and build only the chip with the app or server icon in front as new. Leave existing statuses as they are. Draw all catalog statuses on one small sheet, keeping the contrast measured in M-69.
- New picture needed: yes
- Second check (partly): The differences are real: 24 px high with a 7 px corner against 22 px and fully round, and other warning colours. But section 9 already lists StatusPill as the reused component, and it has a left slot for icons, so the plan largely says which one wins. What is open is the catalog tones and the two-part source icon. That is one shared component, cheap to change. It can join M-53.

### M-23 The page promises one unit is enough while its own rows show known differences

- Screens: v4-8
- Evidence: Subtitle: 'คลาสที่ใช้เฟิร์มแวร์ชุดเดียวกันทดสอบเครื่องเดียวก็พอ'. Row ACK25D is unticked with grey text 'ใช้ผลจาก ACU25X แต่บางฟังก์ชันต่างกัน', while it lists 'สเปคต่างกัน 5 จุด' and a function that works on ACU25X but not on ACK25D. The total 'เลือก 8 จาก 14 เครื่อง' does not count rows with warnings. [merged: ux-13]
- Principle: Truthful status; error prevention
- Impact: Lead in a hurry: trusts the headline and leaves out a unit already shown to behave differently.
- Fix: Subtitle: 'คลาสที่ใช้เฟิร์มแวร์ชุดเดียวกันอาจทดสอบเครื่องเดียวได้ ตรวจคำเตือนก่อนเลือก'. Mark rows with a difference 'ควรพิจารณาทดสอบ' and add 'มีคำเตือน 3 คลาส' beside the total. The suggestion rule itself stays.
- New picture needed: yes
- Second check (partly): The quote leaves out the rest of the subtitle: 'ระบบแค่แนะนำ คุณเป็นคนเลือก'. The amber warnings stand directly inside the rows, and the brief fixes suggestion only plus a warning. What remains is a wording fix ('ก็พอ' is too strong) and a warning count beside the total. Three classes with a function difference is the right number.

### M-34 Reason and note fields have no visible label

- Screens: v4-9, v4-10, v4-13
- Evidence: v4-9: 'เหตุผล (ต้องกรอกถ้าไม่อนุมัติ)' is only a placeholder at 3.19:1 and disappears while typing. v4-10: the box with 'อ่านจากเครื่องด้วยเครื่องมือเซอร์วิส' has no label. v4-13: the box beside 'ต่างจากสเปค ผ่านแอป' has no label and does not say whether it is required. v4-4 and v4-6 do label their reason. [merged: a11y-06]
- Principle: WCAG 3.3.2 Labels or Instructions, 1.3.1
- Impact: Lead: learns that a reason is required only after pressing reject. Speech and screen reader users have no field name.
- Fix: Visible labels: 'เหตุผล' with the hint 'ต้องกรอกถ้าปฏิเสธ' (v4-9), 'หมายเหตุ' (v4-10), 'สิ่งที่พบ' with required or optional (v4-13). Draw one error state under the field.
- New picture needed: yes
- Second check (partly): True that the three fields have no visible label, and the placeholder is 3.19:1. The effect is overstated: the v4-9 placeholder says before any press that a reason is required to reject, so the lead does not learn it only afterwards. The contrast is drawing drift (M-58). Adding labels is a small text change that forces no flow rework. Whether the v4-13 note is required is already in M-30.

### M-35 Five Products entries push Test cases, and on small screens Approvals, out of view

- Screens: All (sidebar)
- Evidence: At 1440x900 Products adds 236 px and 'เทสต์เคส' starts at y=953, outside the window; without it, about y=717. With the app's 42 px rows Products ends near y=720, so 'การอนุมัติ' is at the edge of a 768 px screen. The menu code has no place for a count or the tag 'ทุกโปรเจกต์', and the Project settings group is not drawn. Minor because the order can change later without rework. [merged: ux-10, system-sidebar-growth]
- Principle: Frequency-based navigation; visibility
- Impact: Testers and leads: scroll the menu for daily work. Leads may not notice waiting approvals.
- Fix: Place Products after Library inside a project (first when no project is open), or let groups collapse and remember it. Repeat the waiting count as a quick view on AC models. Add an optional badge and tag to the menu types. Check the full menu at 1366 x 768 when redrawing the shell (M-11).
- New picture needed: yes
- Second check (confirmed): Measured: 'เทสต์เคส' text starts at y=953 and its row at 945 in a 900 px window, and Products takes about 236 px. NavItem has no field for a badge and NavSection none for a tag. The app's menu scrolls, so nothing is unreachable. Minor is right.

### M-36 No at-a-glance answer for executives and managers

- Screens: v4-1, v4-4
- Evidence: v4-1 is a 12-row work table with one line at the bottom, 'บันทึกครบ 4 เลขแล้ว 13 จาก 30 คลาส'. v4-4 counts models per version but not how ready they are. Minor because a strip can be added later without rework. [merged: roles-08]
- Principle: Visual hierarchy; visibility of system status
- Impact: Executive (viewer role) and manager: count by hand or ask a lead.
- Fix: One compact strip above the table on v4-1 with counts that also filter: supported, planned, not planned, not set, classes without IDs, open differences. On v4-4 one line per planned card: confirmed functions of the total and open differences. No new page or role.
- New picture needed: yes
- Second check (confirmed): v4-1 has only the footer line with ID counts and v4-4 only model counts per version. The strip is an improvement that can come later without rework, so minor is right.

### M-37 'ต้องดูแล' does not work as a work list, and server differences do not reach the server team

- Screens: v4-1, v4-6
- Evidence: The column is last, has no filter, sort or quick view. Its warnings are not shown as links; the row opens Functions first. 'ต่างจากเซิร์ฟเวอร์ 1' has no badge on the tab 'ฟีเจอร์ฝั่งเซิร์ฟเวอร์ 4', while Functions and Classes have one. Nothing says a newer run clears it. 17 of 30 class chips are amber for missing IDs, more than the real alerts. [merged: ux-15, flow-16, flow-19 (v4-1 attention part)]
- Principle: Visible status and next step; selective attention
- Impact: Lead and server team: scan every row to find their work.
- Fix: Quick views 'ต้องดูแล' and 'ยังขาดเลข' with counts. Link each warning to its tab and add the badge on the server tab. Add 'หายไปเมื่อผลรอบใหม่ตรงกับเซิร์ฟเวอร์'. Draw missing IDs in neutral dashed grey.
- New picture needed: yes
- Second check (confirmed): v4-1 has no filter or quick view for 'ต้องดูแล', and the server tab shows only 4, without a warning mark, on every model screen. 30 minus 13 gives 17 amber chips. The API already returns the attention counts per row, so this is cheap to add.

### M-38 Several words for the same waiting work, and a page name that says too little

- Screens: v4-1, v4-2, v4-3, v4-9
- Evidence: v4-1 separates 'ต่างจากสเปค 1' and 'รออนุมัติ 2'; v4-9 counts them as 'รออนุมัติ 3'; v4-2 says 'รอตรวจ 1'. The page is just 'การอนุมัติ' in a tool that also has report sign-off and case reviews. [merged: ux-14]
- Principle: Consistency; specific labels
- Impact: Lead: cannot match the counts and may look here for reports to sign.
- Fix: Name the page 'อนุมัติข้อมูลรุ่น' and the tab 'รอตรวจ 3', and use 'รอตรวจ' for open differences everywhere. Keep 'รออนุมัติ' for proposals. Do not use 'รอตัดสิน': v4-10 already uses it for the run judgement.
- New picture needed: yes
- Second check (confirmed): Checked: v4-1 shows 'ต่างจากสเปค 1' and 'รออนุมัติ 2', v4-9 shows 'รออนุมัติ 3', and v4-2 uses 'รอตรวจ 1'. The sums agree, only the words differ. 'รอตัดสิน' is indeed already the run judgement on v4-10.

### M-39 Amber means too many things; unsaved rows look like problems

- Screens: v4-13, v4-3, v4-6, v4-11
- Evidence: Amber marks differences, waiting, Develop, missing IDs and unsaved edits. On v4-13 'ดูการใช้พลังงาน' is amber although it says 'ใช้ได้' and 'ตรงกับเซิร์ฟเวอร์'. The unsaved mark is only #fffaf0 on white (1.04:1). [merged: ux-16, a11y-07 (v4-13 part), system-result-control-clear (yellow part), flow-19 (v4-13 part)]
- Principle: Similarity; WCAG 1.4.1 Use of Color
- Impact: Tester: reads a correct result as a problem and cannot see which rows 'ยังไม่บันทึก 2 รายการ' means.
- Fix: Mark unsaved rows with a dot and a short text in the wording of M-33. Keep the amber row for differences only.
- New picture needed: yes
- Second check (confirmed): On v4-13 the row 'ดูการใช้พลังงาน' has the same pale yellow as the difference row although it says 'ตรงกับเซิร์ฟเวอร์'. #fffaf0 on white is 1.04:1.

### M-40 Changed IDs in the earlier set are marked only by a pale blue box

- Screens: v4-3
- Evidence: SW-4119 and EE-2213 have a blue fill (1.15:1), a blue outline (1.43:1) and blue text. The legend is an empty blue box, 'เปลี่ยนไปในชุดถัดมา'. [merged: a11y-07 (v4-3 part)]
- Principle: WCAG 1.4.1 Use of Color
- Impact: Colour-blind and screen reader users: must compare the IDs by hand.
- Fix: Add a small change icon in the marked ID and in the legend, and the hidden text 'เปลี่ยน'.
- New picture needed: yes
- Second check (confirmed): The style is fill #e4eafd with a 1 px #c7d3f8 inset line and blue bold text, and the key is an empty box of the same colours. Not colour alone in the strict sense, since the box and bold text also differ, but the box is too pale to rely on. A small icon solves it.

### M-41 'Confirmed not supported' is green on one screen and grey on another

- Screens: v4-2, v4-7, v4-13
- Evidence: v4-2 Soft airflow via remote: spec 'ไม่รองรับ' with green 'ตรงสเปค RUN-11'; v4-7 shows this case in grey. On v4-13 rows with spec 'ไม่รองรับ' offer the same pair, and the only pressed 'ใช้ไม่ได้' drawn is amber. [merged: ux-17]
- Principle: Consistency
- Impact: Reader: takes green as 'the remote supports it'. New tester: thinks pressing 'ใช้ไม่ได้' reports a fault when it is expected.
- Fix: Use grey 'ยืนยันแล้ว: ไม่รองรับ' on v4-2 as in plan 4.1. On v4-13 draw one such row pressed, with 'ตรงสเปค'.
- New picture needed: yes
- Second check (confirmed): v4-2 shows Soft airflow via remote with spec 'ไม่รองรับ' and a green 'ตรงสเปค RUN-11'; v4-7 shows such cells in grey. Note: the 'not green' rule of plan 4.1 is written for the matrix cell, so extending it to v4-2 is a small decision, not a breach of the plan.

### M-42 Two result counts on the run page are not explained

- Screens: v4-10, v4-13
- Evidence: The top shows 'ทดสอบแล้ว 20 / 32' and 'อัตราผ่าน 100%'; below stands 'บันทึกผลแล้ว 20 จาก 74 รายการ'. 74 is 37 functions x 2 paths and leaves out the 4 server features, although the section is 'ผลทดสอบฟังก์ชันและฟีเจอร์'. The closed row has no place for a difference. [merged: ux-18]
- Principle: Visibility of system status
- Impact: New tester: thinks finishing the cases fills in the functions, or that 100% covers both.
- Fix: 'เทสต์เคส 20 / 32' and 'ฟังก์ชัน 20 จาก 74 · เซิร์ฟเวอร์ 0 จาก 4', the line 'บันทึกแยกจากผลเทสต์เคส', and a chip 'ต่างจากสเปค n' on the closed row.
- New picture needed: yes
- Second check (confirmed): Both counts read 20 for different things, and 74 is 37 functions x 2 paths without the 4 server features, although the section title includes features. The closed row shows no difference count.

### M-43 Four IDs in one line have no indoor / outdoor label

- Screens: v4-2, v4-3, v4-9, v4-13
- Evidence: 'SW-4120 / SW-5120 · EE-2214 / EE-3310' appears without a key. Only v4-8 and v4-12 explain it: 'SW และ EEPROM แสดงเป็น คอยล์เย็น / คอยล์ร้อน'. [merged: ux-19]
- Principle: Recognition rather than recall
- Impact: Tester and lead: must remember the order when checking for a wrong ID.
- Fix: Small prefixes in the shared component ('เย็น SW-4120 · ร้อน SW-5120'), or the four labelled fields on approval cards.
- New picture needed: yes
- Second check (confirmed): v4-2, v4-13, the waiting strip on v4-3 and the second card on v4-9 show four IDs without a key. Only v4-8 and v4-12 have the note. The main table on v4-3 and the first card on v4-9 are labelled correctly.

### M-44 Thai wording that is ambiguous or unnatural

- Screens: v4-4, v4-5, v4-9, v4-10, v4-12, v4-13 (Thai)
- Evidence: 'กำหนด' is a date label and a button on v4-4. One action is 'เลื่อน', 'วางแผน', 'กำหนด' and 'เปลี่ยนแผนของแอป'. 'หัวหน้าทีม' (v4-2, v4-13) against 'หัวหน้า' (v4-9, v4-10). 'เมื่อไร ใคร' (v4-12), 'ผลนับให้รุ่นนี้กับเลข 4 ตัวนี้' (v4-13) and 'แก้ก่อน…' (v4-9) read like literal translation. [merged: ux-20]
- Principle: Consistent, natural terms
- Impact: Every Thai user hesitates a little; the i18n file gets inconsistent strings.
- Fix: 'เลือกเวอร์ชัน' for the Set button; one verb 'เปลี่ยนแผน'; 'หัวหน้าทีม' everywhere; 'วันที่และผู้แก้ไข'; 'ผลนี้นับเฉพาะ ACU25X ที่ใช้ SW/EEPROM ชุดนี้'; 'แก้ไขก่อนอนุมัติ…'.
- New picture needed: no
- Second check (partly): Confirmed: 'กำหนด' is both a date label and a button on v4-4, 'หัวหน้าทีม' and 'หัวหน้า' are mixed (the app labels Lead as 'หัวหน้าทีม'), and 'เมื่อไร ใคร' and 'แก้ก่อน…' read like literal translation. Not a defect: 'เลื่อน' for a model that has a version and 'วางแผน' for one that has none are different starting points, as Move and Plan in English.

### M-45 Market status is hidden under a tab named App support, and one fact is repeated

- Screens: v4-5
- Evidence: The first card in 'รองรับในแอป' is 'สถานะในตลาด'. Its edit button is in the card, the one for app support is in the page header. 'มีแผนรองรับใน 1.1.8' appears in the header, the card and the table. [merged: ux-21]
- Principle: Labels should describe content; proximity
- Impact: Lead: does not look for Discontinued under App support.
- Fix: Name the tab 'สถานะและแผนแอป' and put each edit button in its own card. Keep the table under the timeline: it is the text version of the drawing (M-65).
- New picture needed: yes
- Second check (partly): Plan section 9 places market status on this tab on purpose ('App support (with market status)'), and the market chip is always visible in the header, so the fact itself is not hidden. The tab name and the two different places for the edit buttons are fair small improvements.

### M-46 History shows the day but not the time

- Screens: v4-12
- Evidence: Eight of the 11 visible rows are dated '18 ธ.ค. 2026' by two people. The stored time is exact. [merged: ux-22]
- Principle: An audit trail needs an order that can be checked
- Impact: Lead: cannot tell whether the server change came before or after the plan move.
- Fix: Add HH:mm after the date.
- New picture needed: no
- Second check (confirmed): Counted: 8 of the 11 visible rows are dated 18 ธ.ค. 2026, by Demo Lead and Demo Server. The list is newest first, so the order can be guessed, but the time is stored and cheap to show.

### M-47 No agreed answer for conflict, save failure and empty results

- Screens: All catalog screens
- Evidence: The plan defines 409 for two people editing, a changed catalog at import and an outdated proposal, but not what the user sees or whether typed values stay. No screen shows loading, save failed, no results or an empty approvals list. [merged: flow-17]
- Principle: Help users recover from errors
- Impact: Any editor: may retype work after a conflict, and every page may answer differently.
- Fix: One table in the plan: use the existing EmptyState and ErrorAlert. For 409 name who changed it, keep the typed values, and offer to see the new value or apply again.
- New picture needed: no
- Second check (confirmed): The plan defines the 409 cases but not what the person sees or whether typed values stay. No screen shows a failed save or an empty list. EmptyState and ErrorAlert already exist in the app, so a written rule is enough.

### M-48 Shared lists promise a history but offer no place to read it, no confirmation and no restore

- Screens: v4-14, v4-12, v4-4
- Evidence: 'ทุกการแก้ไขเก็บไว้ในประวัติ', but the only history drawn belongs to one model, while changes to features, versions and sizes have no model. 'เลิกใช้' on a feature used by 6 models has no '...' and no confirmation, and no retired row with Restore is drawn. [merged: roles-10, flow-18 (v4-14 part)]
- Principle: User control; match between text and system
- Impact: Server team: cannot check who renamed a feature or undo a wrong retire. Leads have the same gap for app version dates.
- Fix: Add 'ประวัติ' in v4-14 and in the App versions dialog, a confirmation with the number of models, and a collapsed group 'เลิกใช้แล้ว' with 'นำกลับมาใช้'.
- New picture needed: yes
- Second check (confirmed): By the plan, history rows of shared lists have no model, and the only history drawn is the tab of one model. 'เลิกใช้' on a feature used by 6 models shows no confirmation, and no retired row or restore is drawn; the plan also names no restore route for features.

### M-49 'Same configuration, different result' is drawn only on Compare

- Screens: v4-1, v4-2, v4-7, v4-13
- Evidence: v4-8 warns 'ผลทดสอบต่างกัน: Self clean ผ่านแอป ใช้ได้บน ACU25X (RUN-13) แต่ใช้ไม่ได้บน ACK25D (RUN-07)'. The plan wants the warning on both models, but on v4-1 ACK**D shows '–' and no other drawn state includes it. [merged: roles-09]
- Principle: Visibility of system status
- Impact: Tester or lead working on ACK**D never sees the conflict.
- Fix: One information line in the opened row on v4-2 with both run codes and no decision buttons. Say whether it counts under 'ต้องดูแล'.
- New picture needed: yes
- Second check (partly): Only v4-8 draws the warning, and plan 4.1 and criterion 7 want it on both models. Correction: v4-2 shows class 35, which has another EEPROM, so having no warning there is right; it belongs to ACU25X and ACK25D. The '–' for ACK**D on v4-1 follows the plan, whose attention counts leave this case out. Decided but not drawn.

### M-50 Decided in the plan but not drawn: which missing pictures are really needed

- Screens: v4-8, v4-9, v4-11, v4-5 and user administration
- Evidence: Plan section 9 lists them; this is only a ranking. A picture is needed for the correction dialog when several classes share the wrong record, for choosing a plan with its units list after 'ใช้ 8 เครื่องในแผนการทดสอบ', and for the App versions list. The view 'SW ตรงกันอย่างเดียว' is only a button and not in the list. [merged: roles-11]
- Principle: Completeness for handover
- Impact: Developers of rounds 2, 4 and 5 stop or guess at steps that change many records.
- Fix: Draw these four at the start of rounds 2, 4 and 5. Describe Edit first, past imports and the Server team switch in text with existing patterns.
- New picture needed: yes
- Second check (confirmed): Section 9 already lists the first three, each with a mockup at the start of its round, so this is only a useful ranking. The 'SW ตรงกันอย่างเดียว' view is really absent from the list and is described only in plan 4.4.

### M-51 v4-13 is drawn as its own page, but the plan calls it a section of the run page

- Screens: v4-10, v4-13
- Evidence: v4-13 has its own breadcrumb, title, 'บันทึกผล' and 'ไม่บันทึก'. v4-10 has a closed row and a button 'บันทึกผล'. The plan names no route. [merged: system-results-page-or-section]
- Principle: Clear navigation model
- Impact: The developer must guess; the tester's way back and the leave warning depend on it.
- Fix: Keep the separate page as drawn, because of up to 74 results. Add the route to the plan and let the row on v4-10 open a read-only summary.
- New picture needed: no
- Second check (confirmed): v4-13 has its own breadcrumb, title and save buttons, while plan section 9 says 'a new section Function and server results on the run page' and gives no route. v4-10 shows both an opening row and the button 'บันทึกผล'. One sentence in the plan solves it.

### M-52 Model page tabs carry more than the shared tabs offer

- Screens: v4-2, v4-3, v4-5, v4-6, v4-12
- Evidence: UnderlineTabs takes text and a link. The drawing adds icon, count, warning count and lock. At 1024 the row is 166 px too wide, 226 px for the server team. The model page also lacks the help sign. [merged: system-tabs-extended]
- Principle: Consistency; responsive behaviour
- Impact: Small for desktop users; 'ประวัติ' disappears first on narrow windows.
- Fix: Add an optional warning count and horizontal scroll to UnderlineTabs. Drop icons, plain totals and locks; the line on v4-6 already says what is read only. Add the help sign.
- New picture needed: yes
- Second check (confirmed): UnderlineTabs takes only id, label and href, with no scroll. The tabs run past the edge at 1024 (182 px in English in the drawing's layout, about 166 px with the app's padding). The help sign is already required by the plan ('Every page ships with its help'), so that part needs no decision.

### M-53 Sizes of titles, buttons, menu and dialogs differ from the real app

- Screens: All
- Evidence: Page title 28 px bold against 24 px semibold; buttons 38 against 36 px; top bar 66 against 61 px; menu 248 against 240 px. Dialogs have a grey footer and no x; the shared Dialog has an x and no strip. [merged: system-token-drift]
- Principle: Consistency with the design system
- Impact: No harm to users, but the screenshot comparison (criterion 20) shows false differences.
- Fix: State in the plan that existing components decide sizes and frames, and the mockup decides content and order. Use the real values when the pictures are redrawn.
- New picture needed: no
- Second check (confirmed): Measured in the drawings: title 28 px bold, top bar 66 px, buttons 38 px. In the app: 24 px semibold, 61 px, 36 px (h-9) and a 240 px menu. The shared Dialog has an x and no grey footer. No effect on users.

### M-54 No stated lower limit for the screen width

- Screens: All
- Evidence: At 1024 the menu leaves 728 px. There v4-1, 3, 4, 6, 7, 11, 12 and 13 need sideways scrolling, and the result buttons on v4-13 overlap the next column. [merged: system-small-screens]
- Principle: Responsive behaviour, desktop first
- Impact: Limited, because the team works on PCs; a viewer on a tablet can be stuck.
- Fix: One rule in the plan: full use from 1280 px; below that, tables scroll in their card with the first column fixed and two columns become one.
- New picture needed: no
- Second check (confirmed): Overflow at 1024 is confirmed for all the listed screens, and also for v4-2, v4-5 and v4-9. The proposed rule needs a correction: as drawn, 1280 is not full use either. v4-7 is 159 px too wide there, v4-3 up to 105 px and v4-6 59 px, so these need table scrolling or a redraw at 1280 too.

### M-55 Icon-only and repeated controls need names

- Screens: v4-1 to v4-4, v4-6 to v4-9, v4-12 to v4-14
- Evidence: Icon only: '...', x on the model chips (14 px), chevrons, locks, tab badges. Repeated: three 'เลื่อน' (v4-4), three 'เปลี่ยนชื่อ' and 'เลิกใช้' pairs (v4-14), 20 switches (v4-6), one 'ใช้ได้ / ใช้ไม่ได้' pair per function and path (v4-13). 'EE-2261' to 'EE-2216' depends on strikethrough and an arrow. [merged: a11y-08]
- Principle: WCAG 4.1.2 Name, Role, Value; 2.4.6
- Impact: Screen reader and speech users: many identical names.
- Fix: Add a naming table to plan section 9, for example 'เลื่อน ACU**X', 'Eco ผ่านแอป: ผลทดสอบ', 'จาก EE-2261 เป็น EE-2216'. Use IconButton, and at least 24 px for the chip x.
- New picture needed: no
- Second check (partly): Names for repeated buttons are not visible in a picture and are worth a short note. But missing names in the drawing are not a defect, and the app already has an IconButton component. Corrections: v4-4 has four 'เลื่อน' buttons, not three (one is behind the dialog), and v4-14 has four 'เปลี่ยนชื่อ'. The 14 px x should get a target of at least 24 px.

### M-56 One chevron means 'go to a page' and 'open the row'

- Screens: v4-1, v4-2, v4-3
- Evidence: On v4-1 the right chevron opens the model page; on v4-3 the same one opens the row. On v4-2 rows open with a chevron on the left. Nothing shows whether the row, the name or only the icon can be pressed. [merged: a11y-09]
- Principle: WCAG 3.2.4 Consistent Identification
- Impact: Users cannot predict what a row does; keyboard users may have nothing to press.
- Fix: Going to a page: make the model code a link. Opening: left chevron and name as one button at least 24 px high, on v4-2 and v4-3.
- New picture needed: yes
- Second check (confirmed): Checked: a right chevron at the row end opens a page on v4-1 and expands the row on v4-3, while v4-2 expands with a chevron on the left. What is pressable is not stated.

### M-57 No rule for announcing values that change after an action

- Screens: v4-6, v4-8, v4-10, v4-11, v4-13
- Evidence: These change without a page load: 'ยังไม่บันทึก 1 รายการ', 'เลือก 8 จาก 14 เครื่อง', 'ยังไม่มีชุดนี้ในระบบ', 'ยังต้องเลือกอีก 1 ค่า' and the new difference line on v4-13. The plan does not mention it; other TMT pages use status regions. [merged: a11y-11]
- Principle: WCAG 4.1.3 Status Messages
- Impact: Screen reader user: does not learn that IDs are unknown or that the import can be confirmed.
- Fix: One polite status region per page for counts and the ID match. Keep focus in place and put the new note field right after its control.
- New picture needed: no
- Second check (confirmed): The listed counts and match messages change without a page load, and the plan says nothing about announcing them. The app already uses status regions in about 20 places, so one line in the plan is enough.

### M-58 Placeholder grey and pale outlines in the drawing are too weak

- Screens: All
- Evidence: Placeholders #8a90a0: 3.19:1 on white (4.5:1 needed); the app's Input uses #5b6272 (6.11:1), so this is drift in the drawing. Header chip icons 2.50 to 2.86:1. Empty checkbox and radio outline 2.59:1; the app's own outline token is 1.42:1. [merged: a11y-12]
- Principle: WCAG 1.4.3 and 1.4.11 Contrast
- Impact: Users with low vision: miss hints and empty checkboxes, which matter on Compare.
- Fix: Build with the app's tokens, not #8a90a0. Raise the outline of checkboxes and radios to 3:1 as a separate change for the whole app; it does not block this menu.
- New picture needed: no
- Second check (confirmed): Measured: #8a90a0 on white is 3.19:1, the app's muted text #5b6272 is 6.11:1 and its input outline #d5d9e0 is 1.42:1. The drawn checkbox outline is rgb(154,161,176), about 2.6:1. Drawing drift plus an existing issue for the whole app; it does not block this menu.

### M-59 English function names miss the Thai meaning in places and need a language mark

- Screens: v4-2, v4-6, v4-7, v4-8, v4-9, v4-13 (Thai)
- Evidence: v4-2 and v4-13 add the meaning ('Quiet outdoor คอยล์ร้อนเงียบ'); the v4-7 headers, the v4-8 warnings ('Self clean, Night setback, Comfort position, Room humidity') and v4-9 ('Soft airflow') do not. 42% of the text pieces on Thai screens are 12 to 12.5 px. [merged: a11y-13]
- Principle: WCAG 3.1.2 Language of Parts
- Impact: Managers and executives who do not know the workbook names cannot understand the warnings. A Thai screen reader voice reads the names badly.
- Fix: Mark function names as English in the shared component. Show the Thai meaning (if M-03 keeps it) in the cell panel and at first use on v4-8 and v4-9. Use at least 13 px for Thai sentences.
- New picture needed: no
- Second check (confirmed): Measured again: 43% of the text pieces on Thai screens are 12.5 px or smaller. The v4-7 headers and v4-8 warnings show English names only. Correction: the v4-7 popup already adds the meaning ('Soft airflow ลมนุ่มสบาย'), so the cell panel there is done. It depends on M-03.

## Good, keep (13)

### M-60 Unit, app and server facts stay visibly apart

- Screens: v4-1, v4-2, v4-5, v4-6, v4-7, v4-12
- Evidence: App chips carry a phone icon and server chips a server icon in the list, tabs, matrix and history. Market status is a different chip: 'ขายอยู่' next to 'มีแผนรองรับใน 1.1.8' is clear at once. [merged: ux-23, system-good-three-sources]
- Principle: Similarity and common region
- Impact: Every role sees which team owns a value.
- Second check (partly): The strength is real in the list, model header, tabs and history, where app chips carry a phone icon and server chips a server icon. Two details are wrong: the matrix cells carry no server icon (they use power, calendar and pin icons under a separate card headed 'จากเซิร์ฟเวอร์'), and app support is not shown in the matrix. On v4-1 server features are plain text, not chips.

### M-61 Unknown is never shown as No

- Screens: v4-1, v4-4, v4-6, v4-7, v4-12
- Evidence: 'ยังไม่บันทึก' and 'ปิด' are different values. 'ยังไม่ระบุ / ยังไม่มีใครตัดสินใจ' stands apart from 'ไม่มีเวอร์ชัน / ตัดสินใจแล้วว่าไม่อยู่ในแผน'. [merged: roles-14]
- Principle: Match with the real world
- Impact: Executives and viewers do not read missing data as a decision.
- Second check (confirmed): v4-1 shows 'ปิด: พลังงาน' and 'ยังไม่บันทึก' as different values, v4-4 separates 'ยังไม่ระบุ' from 'ไม่มีเวอร์ชัน', and the v4-7 legend separates 'ปิด' from '–'. One limit: on v4-6 the edit control does not draw Off (M-01).

### M-62 The person who decides sees the effect before pressing

- Screens: v4-9, v4-11
- Evidence: 'ก่อนและหลัง' shows EE-2261 struck out and EE-2216 in a labelled grid. 'ถ้าอนุมัติ' names the class, the run that keeps the old ID and what happens to its results. v4-11 names the unit that 'จะต่างจากสเปค'. [merged: ux-24, flow-20, roles-12]
- Principle: Error prevention
- Impact: Lead and manager: can decide on data shared by all projects without opening other pages.
- Second check (confirmed): True for the correction card on v4-9 and for the spec change on v4-11 ('ACP25GH จะต่างจากสเปค'). It is not yet true for the 'ต่างจากสเปค' card on v4-9 (M-22) or for the ID conflict options on v4-11 (M-06), so do not read it as true for the whole of both screens.

### M-63 The classes tab shows which firmware is in which size at a glance

- Screens: v4-3
- Evidence: Two-level headers SW ID / EEPROM ID with คอยล์เย็น / คอยล์ร้อน, period and source per row, earlier sets inside the class, waiting proposals directly under their class. 'แก้เลขที่ผิด' and 'เพิ่มชุดใหม่' are separate, with a line on when to use each. [merged: ux-25]
- Principle: Proximity; progressive disclosure
- Impact: Testers and leads find the current IDs and their history in one place.
- Second check (confirmed): Seen on v4-3: two-level headers, period and source per row, the earlier set inside the class, waiting proposals directly under their class, and a line telling when to correct and when to add a new set.

### M-64 Spec, result and evidence stand side by side with details on demand

- Screens: v4-2
- Evidence: Closed groups show 'ทดสอบแล้ว 9 จาก 13' and 'รอตรวจ 1'. Every result has its run code. The opened row gives finding, other classes and decision in three columns. [merged: ux-26]
- Principle: Progressive disclosure
- Impact: All readers: 37 functions x 2 paths stay readable and each claim leads to a run.
- Second check (confirmed): Checked on both languages: group counts, run code on every tested result, and an opened row with finding, other classes and decision in three columns.

### M-65 Moving an app plan is a complete, clear flow with a readable history

- Screens: v4-4, v4-5
- Evidence: A button and a dialog, not dragging. Required reason, 'ช้ากว่าเดิม จาก 20 ม.ค. 2027 เป็น 31 มี.ค. 2027', earlier moves, and a button that names the result: 'เลื่อนไป 1.1.9'. v4-5 repeats the timeline as text and as a table with who and why. [merged: ux-27, flow-21, roles-15, a11y-16, a11y-17]
- Principle: Clear trigger, rule and feedback; WCAG 2.5.7 Dragging Movements
- Impact: Lead: few steps and the reason is always kept. Manager and executive: the best pages for what is supported, what is next and why it moved.
- Second check (confirmed): The v4-4 dialog has the required reason, the date effect 'ช้ากว่าเดิม จาก 20 ม.ค. 2027 เป็น 31 มี.ค. 2027', earlier moves and the button 'เลื่อนไป 1.1.9'. v4-5 repeats the timeline as a table with reason and person. 'Complete' is true for moving a plan, not for the release moment (M-21).

### M-66 The server team's right is in plain words, and the unsaved bar shows old and new value

- Screens: v4-6
- Evidence: 'คุณแก้ฟีเจอร์ฝั่งเซิร์ฟเวอร์ได้ โดยไม่ต้องรออนุมัติ' and 'ส่วนอื่นในเมนูผลิตภัณฑ์ คุณดูได้อย่างเดียว'. The bar names 'แอร์การ์ด ACU50X' with old and new value and an optional reason, while 'ค่าที่บันทึกไว้' still shows the saved value. [merged: flow-22, roles-13]
- Principle: Modeless feedback; easy undo
- Impact: A group new to the tool knows what it may change and what it is about to save.
- Second check (confirmed): The banner text and the unsaved bar are as quoted, and 'ค่าที่บันทึกไว้' still shows 'บางคลาส (2 จาก 4) ใน 1.1.8' while ACU50X is changed but not saved.

### M-67 Testing goes on while an approval waits

- Screens: v4-10, v4-13
- Evidence: 'หัวหน้าหรือผู้จัดการจะตรวจให้ ระหว่างนี้ทดสอบต่อได้' and 'รอบนี้เก็บสำเนาเลขไว้เอง แม้ข้อมูลรุ่นจะถูกแก้ภายหลัง'. On v4-13 the spec stands beside each answer and untested rows may stay empty. [merged: flow-23, roles-16]
- Principle: Do not block the main task
- Impact: Tester: records honestly and quickly and knows the run record is safe.
- Second check (confirmed): Both sentences are on v4-10 as quoted. v4-13 shows the spec beside each answer and says that untested functions may stay empty.

### M-68 The import cannot go through with an open conflict and says why

- Screens: v4-11
- Evidence: 'ยังต้องเลือกอีก 1 ค่า' stands beside the disabled 'ยืนยันนำเข้า'. Nothing is preselected. Warnings are apart with '4 รายการ ยังนำเข้าได้', each with its own named action. [merged: flow-24, a11y-18]
- Principle: Error prevention; WCAG 3.3.1
- Impact: Lead: cannot overwrite a typed ID by accident and knows what is required.
- Second check (confirmed): 'ยังต้องเลือกอีก 1 ค่า' stands beside the disabled confirm button, no option is preselected, and the four warnings are apart with their own actions.

### M-69 Status chips have icon and words and good text contrast

- Screens: All except v4-7
- Evidence: Examples: 'รองรับตั้งแต่ 1.1.6', 'ไม่อยู่ในแผน', 'ต่างจากสเปค RUN-11'. Lowest text contrast in any chip, matrix cell or tooltip is 4.94:1. Exceptions to the words rule are the row marks in M-39 and M-40. [merged: a11y-14, a11y-15]
- Principle: WCAG 1.4.1 and 1.4.3
- Impact: Colour-blind users and people reading a black and white print get the same meaning.
- Second check (confirmed): Measured again over all Thai chips: the lowest text contrast is 4.94:1 (the run code inside the amber chip on v4-2, v4-6 and v4-14). Small limit: the class number chips on v4-1 show missing IDs only by a dashed amber border, helped by the count 'x จาก y' and the legend.

### M-70 All screens fit at 1440 in both languages, and Compare adapts to narrower PCs

- Screens: All
- Evidence: No text outside the page and no clipped table at 1440 and 1920 as drawn, in English and Thai. Compare, the App support tab and the run page also hold at 1280. The app's normal cell padding changes this for v4-1 (M-17). [merged: system-good-1440-fit, system-good-compare-adapts]
- Principle: Layout robustness; responsive layout
- Impact: Thai and English users get the same layout. Leads can choose units on any lab PC and see the reason in words.
- Second check (confirmed): Measured again with a fluid page: no text passes the content edge at 1440 or 1920 on any of the 28 files, and v4-5, v4-8 and v4-10 also hold at 1280 in both languages.

### M-71 The base look is already the app's

- Screens: All
- Evidence: Page, card, border, text and primary colours match globals.css (#f4f5f7, #e6e8ed, #2552d9). Fonts, menu card, breadcrumb, group rows and the blue line of an open row match the real pages. [merged: system-good-foundation]
- Principle: Consistency
- Impact: The menu feels like part of TMT, and most parts can use existing components.
- Second check (confirmed): globals.css has #f4f5f7, #e6e8ed and #2552d9 as stated, and the menu card with the blue bar matches app-sidebar.tsx. The size differences are covered in M-53.

### M-72 One model header and the same five tabs on every model screen

- Screens: v4-2, v4-3, v4-5, v4-6, v4-12
- Evidence: Code, reference number, market status, app status, markets, gen, classes and 'ใช้ใน 6 รอบการทดสอบ' stay in the same place, and tab warnings lead to the work. [merged: system-good-shared-model-header]
- Principle: Orientation; recognition
- Impact: Every role answers the common questions without changing tabs.
- Second check (confirmed): Header content, order and the five tabs are the same on v4-2, 3, 5, 6 and 12. The only differences are the marked class on v4-2, the lock icons on v4-6 and the primary button per tab.
