import type { Locale } from '@/lib/i18n';

/** What the ⓘ next to a page title shows: what the page is for and the usual way to use it. */
export interface HelpText {
  about: string;
  steps: readonly string[];
  note?: string;
}

export const HELP_KEYS = [
  'projects',
  'dashboard',
  'my-work',
  'plans',
  'plan',
  'runs',
  'run',
  'run-report',
  'defects',
  'defect',
  'cases',
  'import',
  'requirements',
  'reviews',
  'shared-steps',
  'case-sets',
  'sessions',
  'session',
  'reports',
  'releases',
  'team',
  'members',
  'suites',
  'settings',
  'templates',
  'integrations',
  'defect-teams',
  'devices',
  'device-stickers',
  'stands',
  'stand-stickers',
  'catalog',
  'catalog-model',
  'catalog-functions',
  'catalog-app-support',
  'catalog-compare',
  'catalog-compare-functions',
  'catalog-import',
  'catalog-imports',
  'catalog-approvals',
  'notifications',
  'api-tokens',
  'api-docs',
  'users',
] as const;
export type HelpKey = (typeof HELP_KEYS)[number];

export const HELP: Readonly<Record<HelpKey, Readonly<Record<Locale, HelpText>>>> = {
  projects: {
    en: {
      about: 'Every project you are a member of. A project holds its own library, plans and team.',
      steps: [
        'Click a project to open its dashboard.',
        'Use the project switcher in the top bar to move between projects.',
        'Ask a system administrator if a project you need is missing.',
      ],
    },
    th: {
      about: 'โปรเจกต์ทั้งหมดที่คุณเป็นสมาชิก แต่ละโปรเจกต์มีคลังเทสต์ แผนการทดสอบ และทีมของตัวเอง',
      steps: [
        'คลิกโปรเจกต์เพื่อเปิดแดชบอร์ด',
        'สลับโปรเจกต์ได้จากตัวเลือกโปรเจกต์ที่แถบด้านบน',
        'ถ้าไม่เห็นโปรเจกต์ที่ต้องการ ให้ติดต่อผู้ดูแลระบบ',
      ],
    },
  },
  dashboard: {
    en: {
      about:
        'How far testing has got in the current release: results, progress by topic and open defects.',
      steps: [
        'Pick a release at the top to see its numbers.',
        'Click a figure or a topic to jump to the plans, runs or defects behind it.',
        'Use Reports for a trend or a report you can export.',
      ],
    },
    th: {
      about:
        'ความคืบหน้าการทดสอบของรุ่นที่ปล่อยปัจจุบัน ได้แก่ ผลทดสอบ ความคืบหน้าตามหัวข้อ และ defect ที่ยังเปิดอยู่',
      steps: [
        'เลือกรุ่นที่ปล่อย (release) ด้านบนเพื่อดูตัวเลขของรุ่นนั้น',
        'คลิกตัวเลขหรือหัวข้อเพื่อไปยังแผน รอบทดสอบ หรือ defect ที่อยู่เบื้องหลัง',
        'ใช้หน้ารายงานเมื่ออยากดูแนวโน้มหรือส่งออกรายงาน',
      ],
    },
  },
  'my-work': {
    en: {
      about: 'Your own list: runs given to you, cases waiting for you and what you tested lately.',
      steps: [
        'Open a topic to continue the run it belongs to.',
        'Switch the range (day, week or month) to see what you tested in that time.',
        'Due dates set by a manager show here and in your notifications.',
        'Time spent adds hands-on, waiting and logged time. Use Log time for set-up or other work outside the cases.',
      ],
    },
    th: {
      about:
        'รายการของคุณเอง ได้แก่ รอบทดสอบที่ได้รับมอบหมาย เทสต์เคสที่รอคุณ และสิ่งที่คุณทดสอบไปแล้วเมื่อเร็วๆ นี้',
      steps: [
        'เปิดหัวข้อเพื่อทำรอบทดสอบที่เกี่ยวข้องต่อ',
        'เปลี่ยนช่วงเวลา (วัน สัปดาห์ หรือเดือน) เพื่อดูว่าคุณทดสอบอะไรไปบ้าง',
        'กำหนดส่งที่ผู้จัดการตั้งไว้จะแสดงที่นี่และในการแจ้งเตือน',
        'เวลาที่ใช้รวมเวลาลงมือทดสอบ เวลารอ และเวลาที่บันทึกเอง ใช้ "บันทึกเวลา" สำหรับงานเตรียมการหรืองานอื่นนอกเคส',
      ],
    },
  },
  plans: {
    en: {
      about:
        'Test plans. One plan is one controlled test report, with a run for each configuration tested.',
      steps: [
        'Create a plan, then add the rows (what is tested, how, and the expected result).',
        'Add a run for each configuration (phone, unit, app version …).',
        'Open a plan to fill in the rows, review it and export the report.',
      ],
    },
    th: {
      about:
        'แผนการทดสอบ หนึ่งแผนคือรายงานผลการทดสอบหนึ่งฉบับ และมีรอบทดสอบ (run) ต่อหนึ่งชุดการตั้งค่าที่ทดสอบ',
      steps: [
        'สร้างแผน แล้วเพิ่มแถว (ทดสอบอะไร ทดสอบอย่างไร และผลที่คาดหวัง)',
        'เพิ่มรอบทดสอบสำหรับแต่ละชุดการตั้งค่า (มือถือ ยูนิต เวอร์ชันแอป …)',
        'เปิดแผนเพื่อกรอกแถว ส่งรีวิว และส่งออกรายงาน',
      ],
    },
  },
  plan: {
    en: {
      about: 'One test plan: its rows, the device under test table, the runs and the sign-off.',
      steps: [
        'Edit the rows and the Device under test table while the plan is open.',
        'Open a run to record results; the plan shows the totals.',
        'Before the plan is completed, TMT names the runs whose unit is not settled. You can go on, but the unit cannot be read again until the plan is reopened.',
        'Print or export the report; Make, Check and Approve sign it in the app.',
      ],
      note: 'A completed plan is locked; reopen it first to change it. Its runs are never overdue; reopening it brings overdue back.',
    },
    th: {
      about: 'แผนการทดสอบหนึ่งแผน ได้แก่ แถวของแผน ตาราง Device under test รอบทดสอบ และการลงนาม',
      steps: [
        'แก้แถวและตาราง Device under test ได้ขณะที่แผนยังเปิดอยู่',
        'เปิดรอบทดสอบเพื่อบันทึกผล แผนจะแสดงยอดรวม',
        'ก่อนแผนเสร็จ ระบบจะบอกรอบที่เครื่องยังไม่เรียบร้อย ทำต่อได้ แต่จะอ่านเลขใหม่ไม่ได้จนกว่าจะเปิดแผนอีกครั้ง',
        'พิมพ์หรือส่งออกรายงาน ผู้จัดทำ ผู้ตรวจสอบ และผู้อนุมัติลงนามในระบบ',
      ],
      note: 'แผนที่เสร็จแล้วจะถูกล็อก ต้องเปิดแผนอีกครั้งก่อนจึงแก้ได้ รอบทดสอบของแผนที่เสร็จแล้วไม่นับว่าเลยกำหนด เมื่อเปิดแผนอีกครั้งจึงนับใหม่',
    },
  },
  runs: {
    en: {
      about:
        'Every test run of the project, whichever plan it belongs to, with its results and pass rate.',
      steps: [
        'Search, or filter by plan status, tester, build and date.',
        'Open a run to record results, or open its plan to review and export the report.',
        'A new run is always created under a plan, so choose the plan first.',
        'In a new run you can choose the unit tested. A copy or re-run takes over only its class: confirm the IDs on the page of the new run.',
      ],
      note: 'Test plans stay the place where the controlled report is written and exported.',
    },
    th: {
      about: 'รอบทดสอบ (run) ทั้งหมดของโปรเจกต์ ไม่ว่าจะอยู่ใต้แผนไหน พร้อมผลและอัตราผ่าน',
      steps: [
        'ค้นหา หรือกรองตามสถานะแผน Tester Build และวันที่',
        'เปิดรอบทดสอบเพื่อบันทึกผล หรือเปิดแผนเพื่อรีวิวและส่งออกรายงาน',
        'รอบทดสอบใหม่ต้องสร้างใต้แผนเสมอ จึงต้องเลือกแผนก่อน',
        'ในรอบทดสอบใหม่เลือกเครื่องที่ทดสอบได้ การคัดลอกหรือทดสอบซ้ำจะเอาไปเฉพาะคลาส ให้ยืนยันเลขในหน้าของรอบใหม่',
      ],
      note: 'แผนการทดสอบยังเป็นที่เขียนและส่งออกรายงานตามฟอร์มควบคุม',
    },
  },
  run: {
    en: {
      about: 'One test run: the cases of a plan tested on one configuration.',
      steps: [
        'Set the result of each case (Pass, Fail, Blocked …) and add a remark or a picture.',
        'Use Fail to report a defect straight from the case.',
        'Opening a case without a result starts its timer. Pause all timers (Time tab) stops them; after idle time you are asked whether the time away counts as waiting time.',
        'The top of the page stays put and the result bar is always at the bottom. The strip shows progress, results (click to filter), judgement, the unit, the pinned environment values, time and defects. Unit, Time and Defects open in the left panel in place of the case list.',
        'Use Log time (Time tab) for set-up or other work outside the cases.',
        'Above the case: previous (K), next (J) and next untested (U). Save and next goes to the next untested case of your filter; with a filter on NG or Blocked it goes to the next row.',
        'When every case has a result, the bar of a lead or manager offers the judgement. Change the result of this case brings the result buttons back.',
        'Open the Unit tab to record the unit tested: model, class and the SW/EEPROM set read from the unit. IDs that are not recorded go to a lead or manager for approval, and you can keep testing. An ID you leave empty counts as not read.',
        'Finish the run when every case has a result.',
        'Keys O N C B T A choose the result, J and K move, Enter saves and goes to the next case. They work in a Thai keyboard layout too. Without a result Enter stays on the case and says so.',
        'A result stays on this computer until the server has taken it. If saving fails (server down, no network, signed out) a yellow line at the bottom says how many are not saved yet; they are sent again by themselves, also after you sign in again or open the app again with the same browser.',
        'If somebody else recorded the case after you opened it, you are asked whose result to keep. Keeping theirs leaves yours as a draft on this computer.',
        'The case list is one flat list on the left. Drag the divider between the list and the case panel to resize them; the width is remembered for you.',
        'The case header shows the id, type, priority and path, with the result saved on the case. Open the More row under it (shown only when the case has such content) for the owner, references, custom fields and case note.',
        'The precondition strip shows the reference pictures of the case. Click a picture to enlarge it.',
        'The case panel has five tabs: Result, History, Defects, Other runs and Comments. Evidence sits under Remark, with who added it and when it was uploaded.',
        'A yellow dot on the Result tab (and a blue dot beside the result in the list) means changes that are not saved yet.',
        'A case with steps shows a steps table: judge the current step with the OK / NG / Blocked buttons or the keys 1 / 2 / 3, and the next step without a result becomes current. Up / Down arrows move between steps. Change reopens a judged step. NG needs a note about what was different (Blocked is optional); Enter in the note box goes to the next step.',
        'Attach picture or video (on the current step, and on an NG or Blocked step) saves a picture or video with that step; you can also paste a screenshot with Ctrl+V while the step note box has focus. The files show as small tiles under the step and a count on its row; Evidence on the Result tab lists only files of the whole case.',
        'Mark all OK (Shift+1) sets every step that has no result to OK and keeps NG and Blocked steps; Undo (Ctrl+Z, when no text box has focus) puts them back. Step results are optional: you can always set the case result directly. The bottom bar shows the suggested case result (any NG gives NG, else any Blocked gives Blocked, all steps OK gives OK) and Enter saves it; a result you choose yourself wins.',
        'After Save and next, or after one result for many cases, an Undo button shows for a few seconds. It takes your result back; the history keeps the line, marked Undone. After one case, what you typed is back in the form.',
        'Set result on several selected cases asks first: only the cases not tested yet, or replace all of them. One text is used for every case; NG needs it.',
        'An NG result needs a text: the actual result, or a note on an NG step.',
        'Hand back run gives the run up: it has no tester afterwards; results stay. A tester chooses only themselves or nobody as tester; a lead or manager gives runs and cases to others. Re-run asks for the build each time.',
        'Full screen (F, 1200 px wide or more) hides the app header and menu. The case stays as it is, typed text and timer included. The head has previous, next and leave; below it the pinned values, View all values (E) and copy. The case list can be hidden; from a case 1000 px wide the tabs stand beside the steps. Esc goes one level per press: an open menu or window, the unit editor (it asks first), the field you type in (the text stays), the left panel, then full screen.',
        'On a phone (under 768 px): one case at a time. The button at the top left opens the case list; the head shows run, scenario, release, build and the unit. At the bottom are OK, NG, Blocked, Other results, Save and Save and next. Tap a step to make it the current one. Editing the run, a result for many cases, Add cases and JUnit upload are done on a computer.',
      ],
      note: 'Suites marked as GUI test suites keep the older case layout.',
    },
    th: {
      about: 'รอบทดสอบหนึ่งรอบ คือเทสต์เคสของแผนที่ทดสอบกับการตั้งค่าหนึ่งชุด',
      steps: [
        'ตั้งผลของแต่ละเคส (ผ่าน ไม่ผ่าน ถูกบล็อก …) และเพิ่มหมายเหตุหรือรูป',
        'กด Fail เพื่อแจ้ง defect ได้จากเคสนั้นเลย',
        'เปิดเคสที่ยังไม่มีผลแล้วตัวจับเวลาจะเริ่มเอง ปุ่มหยุดจับเวลาทั้งหมด (แท็บเวลา) จะหยุดทุกตัว และเมื่อไม่ได้ใช้งานนานระบบจะถามว่านับเวลาที่หายไปเป็นเวลารอหรือไม่',
        'ส่วนหัวของหน้าอยู่กับที่ และแถบบันทึกผลอยู่ด้านล่างเสมอ แถบสรุปแสดงความคืบหน้า ผล (กดเพื่อกรอง) คำตัดสิน เครื่องที่ทดสอบ ค่าสภาพแวดล้อมที่ตรึงไว้ เวลา และ defect โดยเครื่อง เวลา และ Defect เปิดในแผงซ้ายแทนรายการเคส',
        'ใช้ "บันทึกเวลา" (แท็บเวลา) สำหรับงานเตรียมการหรืองานอื่นนอกเคส',
        'เหนือเคสมีปุ่มเคสก่อนหน้า (K) เคสถัดไป (J) และเคสยังไม่ทดสอบถัดไป (U) ปุ่มบันทึกและถัดไปจะไปเคสที่ยังไม่ทดสอบถัดไปในตัวกรอง ถ้ากรอง NG หรือถูกบล็อกอยู่จะไปแถวถัดไป',
        'เมื่อทุกเคสในรอบการทดสอบมีผลแล้ว แถบด้านล่างของหัวหน้าทีมหรือผู้จัดการจะให้ตัดสินผล กด "แก้ผลเคสนี้" เพื่อกลับมาใช้ปุ่มผล',
        'เปิดแท็บเครื่องเพื่อบันทึกเครื่องที่ทดสอบ: รุ่น คลาส และชุด SW/EEPROM ที่อ่านจากเครื่อง เลขที่ยังไม่มีในระบบจะส่งให้หัวหน้าทีมหรือผู้จัดการอนุมัติ ระหว่างนี้ทดสอบต่อได้ เลขที่เว้นว่างหมายถึงไม่ได้อ่าน',
        'จบรอบเมื่อทุกเคสมีผลแล้ว',
        'ปุ่ม O N C B T A เลือกผล J และ K เลื่อนเคส Enter บันทึกแล้วไปเคสถัดไป ใช้ได้แม้แป้นพิมพ์เป็นภาษาไทย ถ้ายังไม่เลือกผล Enter จะอยู่ที่เคสเดิมและบอกให้เลือกผล',
        'ผลที่พิมพ์จะอยู่ในเครื่องนี้จนกว่าเซิร์ฟเวอร์จะรับ ถ้าบันทึกไม่สำเร็จ (เซิร์ฟเวอร์ขัดข้อง ไม่มีเครือข่าย หรือหลุดจากระบบ) แถบสีเหลืองด้านล่างจะบอกจำนวนที่ยังไม่ได้บันทึก ระบบส่งซ้ำเอง รวมถึงหลังเข้าสู่ระบบใหม่หรือเปิดแอปใหม่ด้วยเบราว์เซอร์เดิม',
        'ถ้ามีคนอื่นบันทึกเคสนี้หลังจากคุณเปิด ระบบจะถามว่าจะเก็บผลของใคร ถ้าเก็บผลเดิม ผลของคุณจะเป็นร่างอยู่ในเครื่องนี้',
        'รายการเคสเป็นรายการเรียบทางซ้าย ลากเส้นแบ่งระหว่างรายการกับแผงเคสเพื่อปรับความกว้าง ระบบจำความกว้างไว้ให้แต่ละคน',
        'หัวเคสแสดงรหัส ประเภท ความสำคัญ และตำแหน่งของเคส พร้อมผลที่บันทึกไว้ เปิดแถว "เพิ่มเติม" ใต้หัว (มีเมื่อเคสมีข้อมูลเหล่านี้) เพื่อดูเจ้าของ เอกสารอ้างอิง ฟิลด์กำหนดเอง และหมายเหตุของเคส',
        'แถบเงื่อนไขก่อนทดสอบแสดงรูปอ้างอิงของเคส กดที่รูปเพื่อขยาย',
        'แผงเคสมี 5 แท็บ คือ ผล ประวัติ Defect รอบทดสอบอื่น และความคิดเห็น หลักฐานอยู่ใต้หมายเหตุ พร้อมชื่อคนแนบและวันเวลาที่อัปโหลด',
        'จุดสีเหลืองบนแท็บผล (และจุดสีน้ำเงินข้างผลในรายการ) หมายถึงมีการแก้ไขที่ยังไม่ได้บันทึก',
        'เคสที่มีขั้นตอนจะแสดงตารางขั้นตอน ตัดสินขั้นปัจจุบันด้วยปุ่ม OK / NG / Blocked หรือกดปุ่ม 1 / 2 / 3 แล้วขั้นถัดไปที่ยังไม่มีผลจะเป็นขั้นปัจจุบัน ลูกศรขึ้น/ลงใช้เลื่อนระหว่างขั้นตอน "Change" เปิดขั้นที่ตัดสินแล้วกลับมาแก้ NG ต้องใส่หมายเหตุว่าต่างจากที่คาดอย่างไร (Blocked ไม่บังคับ) และกด Enter ในช่องหมายเหตุเพื่อไปขั้นถัดไป',
        '"Attach picture or video" (ที่ขั้นปัจจุบัน และขั้นที่เป็น NG หรือ Blocked) บันทึกรูปหรือวิดีโอไว้กับขั้นตอนนั้น หรือวางภาพด้วย Ctrl+V ขณะอยู่ในช่องหมายเหตุของขั้นตอน ไฟล์แสดงเป็นแผ่นเล็กใต้ขั้นตอนและมีตัวเลขจำนวนบนแถว ส่วนหลักฐานในแท็บผลแสดงเฉพาะไฟล์ของทั้งเคส',
        '"Mark all OK" (Shift+1) ตั้งทุกขั้นที่ยังไม่มีผลเป็น OK โดยไม่แตะขั้นที่เป็น NG หรือ Blocked และ "Undo" (Ctrl+Z เมื่อไม่ได้พิมพ์อยู่) ย้อนกลับได้ ผลรายขั้นตอนไม่บังคับ ตั้งผลของเคสได้เลยเสมอ แถบด้านล่างแสดงผลที่แนะนำของเคส (มี NG ได้ NG ไม่มีแต่มี Blocked ได้ Blocked ทุกขั้นเป็น OK ได้ OK) กด Enter เพื่อบันทึกผลนั้น ถ้าเลือกผลเองจะใช้ผลที่เลือก',
        'หลังกดบันทึกและไปเคสถัดไป หรือหลังตั้งผลหลายเคส จะมีปุ่มเลิกทำอยู่ไม่กี่วินาที กดแล้วผลของคุณถูกถอนกลับ ประวัติยังเก็บแถวนั้นไว้พร้อมป้าย เลิกทำแล้ว ถ้าเป็นเคสเดียว สิ่งที่พิมพ์ไว้จะกลับมาในฟอร์ม',
        'ตั้งผลหลายเคสจะถามก่อนว่าจะตั้งเฉพาะเคสที่ยังไม่ทดสอบ หรือแทนผลทั้งหมด ใช้ข้อความเดียวกันทุกเคส และผล NG ต้องมีข้อความ',
        'ผล NG ต้องมีข้อความ คือผลที่เกิดจริง หรือหมายเหตุของขั้นตอนที่เป็น NG',
        'ปุ่มส่งคืนรอบ คือสละรอบการทดสอบ หลังจากนั้นจะไม่มีผู้ทดสอบ ผลยังอยู่ ผู้ทดสอบเลือกผู้ทดสอบได้แค่ตัวเองหรือไม่ระบุ ส่วน lead หรือผู้จัดการมอบรอบการทดสอบและเคสให้คนอื่นได้ การทดสอบซ้ำจะถาม Build ทุกครั้ง',
        'เต็มจอ (ปุ่ม F ใช้ได้เมื่อจอกว้างตั้งแต่ 1200 px) จะซ่อนหัวและเมนูของแอป เคสยังอยู่เหมือนเดิมรวมทั้งข้อความที่พิมพ์และตัวจับเวลา ด้านบนมีเคสก่อนหน้า เคสถัดไป และออกจากเต็มจอ ถัดลงมาคือค่าที่ตรึงไว้ ปุ่มดูทุกค่า (E) และคัดลอก ซ่อนรายการเคสได้ และเมื่อแผงเคสกว้างตั้งแต่ 1000 px แท็บจะอยู่ข้างขั้นตอน ปุ่ม Esc ปิดทีละชั้น: เมนูหรือหน้าต่างที่เปิดอยู่ ฟอร์มเครื่อง (ถามก่อน) ช่องที่กำลังพิมพ์ (ข้อความยังอยู่) แผงซ้าย แล้วจึงออกจากเต็มจอ',
        'บนโทรศัพท์ (กว้างไม่ถึง 768 px) แสดงทีละเคส ปุ่มซ้ายบนเปิดรายการเคส หัวหน้าจอแสดงรอบการทดสอบ สถานการณ์ รีลีส build และเครื่อง ด้านล่างมี OK, NG, ถูกบล็อก, ผลอื่น, บันทึก และบันทึกและถัดไป แตะขั้นตอนใดเพื่อให้เป็นขั้นปัจจุบัน การแก้ไขรอบการทดสอบ ใส่ผลหลายเคส เพิ่มเคส และอัปโหลด JUnit ทำบนคอมพิวเตอร์',
      ],
      note: 'ชุดทดสอบที่ตั้งเป็น GUI test ยังใช้หน้าตาเคสแบบเดิม',
    },
  },
  'run-report': {
    en: {
      about: 'The report of one run in the controlled form, ready to print or export.',
      steps: [
        'Check the document number, environment and results.',
        'Print the page or export it to Excel.',
        'Reviewers can comment before the report is signed.',
      ],
    },
    th: {
      about: 'รายงานของรอบทดสอบหนึ่งรอบตามฟอร์มควบคุม พร้อมพิมพ์หรือส่งออก',
      steps: [
        'ตรวจเลขที่เอกสาร สภาพแวดล้อม และผลทดสอบ',
        'พิมพ์หน้านี้หรือส่งออกเป็น Excel',
        'ผู้รีวิวแสดงความคิดเห็นได้ก่อนลงนามรายงาน',
      ],
    },
  },
  defects: {
    en: {
      about: 'Every defect found in testing, with its status, severity and the run it came from.',
      steps: [
        'Filter by status, severity or assignee.',
        '“Stuck > N days” keeps the defects open longer than the days set in Settings › General (Closed and Rejected never count); each row shows how long it has been open.',
        'Under the filters, “Who holds them” shows who has the defects of the list (the Stuck view does not change it); click a name (or Unassigned) to see only theirs. Group by Assignee and Sort: Oldest first help to chase them.',
        'Open a defect to comment, change its status or link it to the tracker.',
        'A fixed defect shows up for retest in the tester’s notifications.',
      ],
    },
    th: {
      about: 'defect ทั้งหมดที่พบระหว่างทดสอบ พร้อมสถานะ ความรุนแรง และรอบทดสอบที่พบ',
      steps: [
        'กรองตามสถานะ ความรุนแรง หรือผู้รับผิดชอบ',
        '“ค้างเกิน N วัน” แสดง defect ที่เปิดอยู่นานกว่าจำนวนวันที่ตั้งใน ตั้งค่า › ทั่วไป (ไม่นับที่ปิดแล้วหรือปฏิเสธแล้ว) แต่ละแถวบอกว่าเปิดมากี่วัน',
        'ใต้ตัวกรอง “ใครถืออยู่” บอกว่าใครถือ defect ในรายการ (ไม่เปลี่ยนตามมุมมองค้าง) กดชื่อ (หรือ ยังไม่มีผู้รับ) เพื่อดูเฉพาะของคนนั้น จัดกลุ่มตามผู้รับผิดชอบและเรียงแบบค้างนานสุดก่อนช่วยให้ตามงานได้ง่าย',
        'เปิด defect เพื่อแสดงความคิดเห็น เปลี่ยนสถานะ หรือเชื่อมกับตัวติดตามงาน',
        'defect ที่แก้แล้วจะแจ้งเตือนTesterให้ทดสอบซ้ำ',
      ],
    },
  },
  defect: {
    en: {
      about:
        'One defect: what happened, how to reproduce it, its history and the run it was found in.',
      steps: [
        'Change the status as the work moves on.',
        'Add comments and attach pictures or logs.',
        'Retest from the linked run once it is fixed.',
      ],
    },
    th: {
      about: 'defect หนึ่งรายการ ได้แก่ สิ่งที่เกิดขึ้น วิธีทำซ้ำ ประวัติ และรอบทดสอบที่พบ',
      steps: [
        'เปลี่ยนสถานะตามความคืบหน้าของงาน',
        'เพิ่มความคิดเห็นและแนบรูปหรือล็อก',
        'ทดสอบซ้ำจากรอบทดสอบที่เชื่อมไว้เมื่อแก้แล้ว',
      ],
    },
  },
  cases: {
    en: {
      about: 'The test case library: suites, sections and every case the team can reuse in plans.',
      steps: [
        'Pick a suite and a section on the left, then add or edit cases.',
        'Search and filter to find a case; drag a case to move it.',
        'Drag the right edge of a column title to change its width; a double click makes it automatic again. A title you widen or narrow shows in full. View › Reset to default puts every column back.',
        'Drag the handle beside the suite box to give long section names more room; a double click brings the default width back.',
        'Import many cases at once from an Excel file.',
      ],
    },
    th: {
      about: 'คลังเทสต์เคส ได้แก่ ชุดทดสอบ หมวด และเทสต์เคสทั้งหมดที่ทีมนำไปใช้ซ้ำในแผนได้',
      steps: [
        'เลือกชุดทดสอบและหมวดทางซ้าย แล้วเพิ่มหรือแก้เคส',
        'ค้นหาและกรองเพื่อหาเคส ลากเคสเพื่อย้าย',
        'ลากขอบขวาของหัวคอลัมน์เพื่อปรับความกว้าง ดับเบิลคลิกเพื่อกลับเป็นอัตโนมัติ เมื่อปรับความกว้างคอลัมน์ชื่อเรื่องเอง ชื่อเคสจะแสดงเต็ม กด มุมมอง › คืนค่าเริ่มต้น เพื่อคืนทุกคอลัมน์',
        'ลากที่จับข้างกล่องชุดทดสอบเพื่อให้ชื่อหมวดที่ยาวมีที่มากขึ้น ดับเบิลคลิกเพื่อกลับเป็นความกว้างเริ่มต้น',
        'นำเข้าเคสจำนวนมากจากไฟล์ Excel ได้ในครั้งเดียว',
      ],
    },
  },
  import: {
    en: {
      about: 'Bring test cases in from the team’s Excel workbooks.',
      steps: [
        'Choose the file and the sheet.',
        'Check how the columns were matched and fix any that are wrong.',
        'Review the preview, then import.',
      ],
      note: 'Nothing is saved until you confirm the import.',
    },
    th: {
      about: 'นำเทสต์เคสเข้าจากไฟล์ Excel ของทีม',
      steps: [
        'เลือกไฟล์และชีต',
        'ตรวจว่าจับคู่คอลัมน์ถูกต้องหรือไม่ แล้วแก้ที่ผิด',
        'ดูตัวอย่าง แล้วกดนำเข้า',
      ],
      note: 'ระบบจะยังไม่บันทึกอะไรจนกว่าคุณจะยืนยันการนำเข้า',
    },
  },
  requirements: {
    en: {
      about: 'What the product must do. Each requirement shows the cases that test it.',
      steps: [
        'Add requirements by hand, from Excel or from Jira.',
        'Link cases to a requirement to see coverage.',
        'A changed requirement flags the cases and tests that depend on it.',
      ],
    },
    th: {
      about: 'สิ่งที่ผลิตภัณฑ์ต้องทำได้ แต่ละข้อกำหนดจะแสดงเทสต์เคสที่ทดสอบข้อนั้น',
      steps: [
        'เพิ่มข้อกำหนดเอง นำเข้าจาก Excel หรือจาก Jira',
        'เชื่อมเทสต์เคสกับข้อกำหนดเพื่อดูความครอบคลุม',
        'เมื่อข้อกำหนดเปลี่ยน ระบบจะทำเครื่องหมายเคสและผลทดสอบที่เกี่ยวข้อง',
      ],
    },
  },
  reviews: {
    en: {
      about: 'Cases sent for review, and the reviews waiting for you.',
      steps: [
        'Open a review to read the case and its changes.',
        'Approve it or send it back with a comment.',
        'Rules (who may review) are set in the project settings.',
      ],
    },
    th: {
      about: 'เทสต์เคสที่ส่งรีวิว และรีวิวที่รอคุณ',
      steps: [
        'เปิดรีวิวเพื่ออ่านเคสและสิ่งที่เปลี่ยน',
        'อนุมัติ หรือส่งกลับพร้อมความคิดเห็น',
        'กฎ (ใครรีวิวได้) ตั้งในการตั้งค่าโปรเจกต์',
      ],
    },
  },
  'shared-steps': {
    en: {
      about:
        'Reusable step sets, such as logging in or pairing the adapter, that cases can include.',
      steps: [
        'Create a set once and add its steps.',
        'Include it in a step-by-step case instead of copying the steps.',
        'Editing a set updates every case that uses it.',
      ],
    },
    th: {
      about: 'ชุดขั้นตอนที่ใช้ซ้ำได้ เช่น เข้าสู่ระบบ หรือจับคู่อะแดปเตอร์ ซึ่งเทสต์เคสนำไปรวมได้',
      steps: [
        'สร้างชุดขั้นตอนครั้งเดียวและเพิ่มขั้นตอน',
        'ใส่ชุดนั้นในเคสแบบทีละขั้นตอนแทนการคัดลอกขั้นตอน',
        'เมื่อแก้ชุด ทุกเคสที่ใช้ชุดนั้นจะเปลี่ยนตาม',
      ],
    },
  },
  'case-sets': {
    en: {
      about:
        'Named lists of cases of one suite (smoke, regression …) that you can reuse when you create or fill a test run.',
      steps: [
        'In Test cases, select cases and choose Add to case set (or name a new set).',
        'Here, open a set to rename it, remove cases or delete it.',
        'When you create a run or add cases to one, pick the case set.',
      ],
      note: 'A run gets the live cases of the set; deleted cases are skipped.',
    },
    th: {
      about:
        'รายการเคสที่ตั้งชื่อไว้ของชุดทดสอบเดียว (เช่น smoke, regression) ใช้ซ้ำตอนสร้างหรือเพิ่มเคสใน Test run',
      steps: [
        'ในหน้าเทสต์เคส เลือกเคสแล้วกด Add to case set (หรือพิมพ์ชื่อชุดใหม่)',
        'ในหน้านี้ เปิดชุดเพื่อเปลี่ยนชื่อ เอาเคสออก หรือลบชุด',
        'ตอนสร้าง run หรือเพิ่มเคสใน run ให้เลือก case set',
      ],
      note: 'run จะได้เฉพาะเคสในชุดที่ยังใช้งานอยู่ เคสที่ถูกลบจะถูกข้าม',
    },
  },
  sessions: {
    en: {
      about: 'Exploratory testing: unscripted, time-boxed sessions with a charter.',
      steps: [
        'Start a session with a charter (what to explore and why).',
        'Take notes and report defects while you test.',
        'End the session and review what was found.',
      ],
    },
    th: {
      about: 'การทดสอบเชิงสำรวจ เป็นเซสชันที่ไม่มีสคริปต์ จำกัดเวลา และมี charter กำกับ',
      steps: [
        'เริ่มเซสชันพร้อม charter (จะสำรวจอะไรและเพราะอะไร)',
        'จดบันทึกและแจ้ง defect ระหว่างทดสอบ',
        'จบเซสชันและทบทวนสิ่งที่พบ',
      ],
    },
  },
  session: {
    en: {
      about: 'One exploratory session: its charter, notes, time and the defects found.',
      steps: [
        'Write notes as you go; they stay with the session.',
        'Report a defect from here and it is linked to the session.',
        'Finish the session when the time is up.',
      ],
    },
    th: {
      about: 'เซสชันเชิงสำรวจหนึ่งเซสชัน ได้แก่ charter บันทึก เวลา และ defect ที่พบ',
      steps: [
        'จดบันทึกไปเรื่อยๆ บันทึกจะอยู่กับเซสชัน',
        'แจ้ง defect จากหน้านี้แล้วจะเชื่อมกับเซสชันให้',
        'จบเซสชันเมื่อหมดเวลา',
      ],
    },
  },
  reports: {
    en: {
      about:
        'Release summary (first tab), trend, summary report, defects, releases, coverage and traceability for the project.',
      steps: [
        'Release summary: pick the release, the builds and the defect statuses not counted (Rejected by default). The quality gate compares open Critical and Major defects, cases executed and pass rate with the criteria a lead sets in Settings › General.',
        'Pass rate = (OK + OK w/ cond.) ÷ (OK + OK w/ cond. + NG + Blocked) over the current results of the release; per build, over the latest result of each case in that build. Still open = defects found up to the build less those closed up to it; closure rate = closed ÷ found so far.',
        'Choose a report and the period.',
        'Open a result to see the plans or defects behind it.',
        'Export the summary report into the controlled form.',
      ],
    },
    th: {
      about:
        'สรุป release (แท็บแรก) แนวโน้ม รายงานสรุปผล defect รุ่นที่ปล่อย ความครอบคลุม และ traceability ของโปรเจกต์',
      steps: [
        'สรุป release: เลือก release, Build และสถานะ defect ที่ไม่นับ (ค่าเริ่มต้นคือ ปฏิเสธ) เกณฑ์ปล่อยเวอร์ชันเทียบ defect Critical และร้ายแรงที่ยังเปิด เคสที่ทดสอบแล้ว และอัตราผ่าน กับเกณฑ์ที่หัวหน้าทีมตั้งใน ตั้งค่า › ทั่วไป',
        'อัตราผ่าน = (OK + OK มีเงื่อนไข) ÷ (OK + OK มีเงื่อนไข + NG + Blocked) จากผลปัจจุบันของ release ส่วนต่อ Build ใช้ผลล่าสุดของแต่ละเคสใน Build นั้น ยังเปิด = defect ที่พบถึง Build นั้นลบที่ปิดแล้วถึง Build นั้น อัตราปิด = ปิดแล้ว ÷ พบทั้งหมดถึงตอนนั้น',
        'เลือกรายงานและช่วงเวลา',
        'เปิดผลลัพธ์เพื่อดูแผนหรือ defect ที่อยู่เบื้องหลัง',
        'ส่งออกรายงานสรุปผลลงฟอร์มควบคุม',
      ],
    },
  },
  releases: {
    en: {
      about:
        'Releases of the product. A release is one step; list the application builds you test under it.',
      steps: [
        'Create a release and give it dates.',
        'Choose the app version that the release tests. When the release name is a version number, press Use to take it; nothing is chosen for you.',
        'App support plan, under Products, shows which AC models are planned for that version. When the version is out, a lead or manager confirms them there.',
        'Add the builds tested in it.',
        'Plans are grouped under their release on the dashboard.',
      ],
      note: 'Project managers and leads create, edit and delete releases. Testers, managers and leads do the same with builds.',
    },
    th: {
      about:
        'รุ่นที่ปล่อยของผลิตภัณฑ์ หนึ่งรุ่นคือหนึ่งขั้น ให้ใส่รายการBuildของแอปที่ทดสอบในรุ่นนั้น',
      steps: [
        'สร้างรุ่นที่ปล่อยและกำหนดวันที่',
        'เลือกเวอร์ชันของแอปที่รุ่นปล่อยนี้ทดสอบ ถ้าชื่อรุ่นปล่อยเป็นเลขเวอร์ชัน กด ใช้ เพื่อเลือกเวอร์ชันนั้นได้ ระบบไม่เลือกให้เอง',
        'เมนู แผนรองรับในแอป ในกลุ่มผลิตภัณฑ์ แสดงว่ารุ่นแอร์ใดมีแผนในเวอร์ชันนั้น เมื่อเวอร์ชันออกแล้ว หัวหน้าทีมหรือผู้จัดการยืนยันรุ่นเหล่านั้นที่หน้านี้',
        'เพิ่มBuild ที่ทดสอบในรุ่นนั้น',
        'แผนจะถูกจัดกลุ่มตามรุ่นที่ปล่อยบนแดชบอร์ด',
      ],
      note: 'ผู้จัดการโปรเจกต์และหัวหน้าทีมสร้าง แก้ไข และลบรุ่นที่ปล่อยได้ ส่วน Build ผู้ทดสอบ ผู้จัดการ และหัวหน้าทีมทำได้',
    },
  },
  team: {
    en: {
      about:
        'Who tests which runs, how far they are, how much work each person has left, and which runs still have no tester.',
      steps: [
        'Choose what to see with the release buttons: every release being tested (with the runs of plans without a release), one release, or another one.',
        'Narrow the list with the views (No tester, Overdue, Not finished), the search and + Filter. Open a topic, then a sub topic, to see its runs; done runs are folded at the end. The numbers on a topic row are those of the whole topic; “shown” says how many runs match.',
        'Tick runs, then choose a person in the panel: each person shows the cases left now and after. A box on a topic, a sub topic or the title ticks only the runs without a tester; “Include … runs somebody has” adds the others. Assign and Change on a row tick that run. Shift+click ticks a range.',
        'The panel also takes runs back, keeps, sets or clears the due date, or sets only the date. Cases given to somebody one by one stay with that person.',
        'Undo (per run, “Undo all” or Ctrl/Cmd+Z) stays until you change the view or leave the page. A run somebody else changed meanwhile is left alone and named. Signatures cleared by a hand-out do not come back.',
        'By person shows every number of everybody in one table; sort by a title, or open a person to see their runs, nearest due date first, and move work from there.',
        'Keys in the list: Up and Down move, Left and Right fold, Space ticks, G goes to Find person, Esc clears the ticks. In Find person, Up, Down and Enter choose.',
        'The People panel counts the cases left to test in plans that are not completed, for the person the case is given to, else the tester of the run. Open/all counts the runs the person tests; cases they only hold in runs of others are part of their cases left. +N is what they have left in the other releases being tested. Click a person to see their runs.',
        'The numbers by person include runs of completed plans, except what is left. Sub topics without runs are listed under the list.',
      ],
      note: 'Only managers and leads can open this page.',
    },
    th: {
      about: 'ใครทดสอบรอบไหน คืบหน้าแค่ไหน แต่ละคนเหลืองานเท่าไร และรอบไหนยังไม่มี Tester',
      steps: [
        'เลือกสิ่งที่จะดูด้วยปุ่มรุ่นที่ปล่อย ได้แก่ ทุกรุ่นที่กำลังทดสอบ (รวมรอบของแผนที่ไม่มีรุ่นที่ปล่อย) รุ่นเดียว หรือรุ่นอื่น',
        'กรองรายการด้วยมุมมอง (ยังไม่มี Tester, เลยกำหนด, ยังไม่เสร็จ) ช่องค้นหา และ + ตัวกรอง เปิดหัวข้อแล้วเปิดหัวข้อย่อยเพื่อดูรอบการทดสอบ รอบที่เสร็จแล้วพับไว้ท้ายสุด ตัวเลขบนแถวหัวข้อเป็นของทั้งหัวข้อ คำว่า ตรงตัวกรอง บอกจำนวนรอบที่ตรง',
        'ติ๊กรอบ แล้วเลือกคนในแผง แต่ละคนแสดงเคสที่เหลือ ก่อน และ หลัง ช่องติ๊กของหัวข้อ หัวข้อย่อย หรือหัวตาราง เลือกเฉพาะรอบที่ยังไม่มี Tester ปุ่ม รวมอีก … รอบที่มีคนทำอยู่ เพิ่มรอบที่เหลือ ปุ่ม มอบหมาย และ เปลี่ยน บนแถวจะติ๊กรอบนั้น Shift+คลิก เลือกเป็นช่วง',
        'ในแผงยังดึงรอบกลับ คงเดิม กำหนด หรือล้างวันกำหนดส่ง หรือตั้งเฉพาะวันกำหนดส่งได้ เคสที่มอบให้คนอื่นเป็นรายเคสยังอยู่กับคนนั้น',
        'เลิกทำ (ทีละรอบ เลิกทำทั้งหมด หรือ Ctrl/Cmd+Z) ใช้ได้จนกว่าจะเปลี่ยนมุมมองหรือออกจากหน้า รอบที่มีคนอื่นเปลี่ยนไปแล้วจะไม่ถูกแตะและบอกชื่อรอบ ลายเซ็นที่ถูกล้างจากการมอบหมายจะไม่กลับมา',
        'ตามคน แสดงตัวเลขของทุกคนในตารางเดียว กดหัวคอลัมน์เพื่อเรียง หรือเปิดดูคนหนึ่งเพื่อเห็นรอบของเขา กำหนดส่งใกล้ก่อน และย้ายงานจากตรงนั้นได้',
        'ปุ่มในรายการ: ลูกศรขึ้นลงเลื่อน ซ้ายขวาย่อขยาย Space ติ๊ก G ไปที่ค้นหาคน Esc ล้างที่ติ๊ก ในช่องค้นหาคนใช้ลูกศรขึ้นลงและ Enter',
        'แผงคนในทีมนับเคสที่ยังไม่ทดสอบในแผนที่ยังไม่เสร็จ ให้คนที่ได้รับมอบเคสนั้น ถ้าไม่มีก็ให้ Tester ของรอบ ค้าง/รวม นับรอบที่คนนั้นเป็น Tester ส่วนเคสที่ถือในรอบของคนอื่นรวมอยู่ในเคสที่เหลือ +N คือเคสที่เหลือในรุ่นอื่นที่กำลังทดสอบ คลิกชื่อเพื่อดูรอบของคนนั้น',
        'ตัวเลขตามคนรวมรอบของแผนที่เสร็จแล้วด้วย ยกเว้นส่วนที่เหลือ ใต้รายการมีหัวข้อย่อยที่ยังไม่มีรอบการทดสอบ',
      ],
      note: 'เฉพาะผู้จัดการและหัวหน้าทีมเท่านั้นที่เปิดหน้านี้ได้',
    },
  },
  members: {
    en: {
      about: 'Who is in this project and what each person may do.',
      steps: [
        'Add a user and choose a role: Viewer, Tester, Manager or Lead.',
        'Change a role or remove a member at any time.',
        'System administrators have lead access to every project.',
      ],
    },
    th: {
      about: 'ใครอยู่ในโปรเจกต์นี้ และแต่ละคนทำอะไรได้บ้าง',
      steps: [
        'เพิ่มผู้ใช้และเลือกบทบาท: Viewer, Tester, Manager หรือ Lead',
        'เปลี่ยนบทบาทหรือเอาสมาชิกออกได้ทุกเมื่อ',
        'ผู้ดูแลระบบมีสิทธิ์หัวหน้าทีมในทุกโปรเจกต์',
      ],
    },
  },
  suites: {
    en: {
      about: 'Suites, their custom fields and the environment labels each suite uses.',
      steps: [
        'Add a suite and choose the fields its cases have.',
        'Set the environment labels shown in runs and reports.',
        'Only leads can edit; everyone else sees it read only.',
      ],
    },
    th: {
      about: 'ชุดทดสอบ ฟิลด์ที่กำหนดเอง และป้ายสภาพแวดล้อมที่แต่ละชุดใช้',
      steps: [
        'เพิ่มชุดทดสอบและเลือกฟิลด์ที่เคสของชุดนั้นมี',
        'ตั้งป้ายสภาพแวดล้อมที่แสดงในรอบทดสอบและรายงาน',
        'เฉพาะหัวหน้าทีมแก้ได้ คนอื่นดูได้อย่างเดียว',
      ],
    },
  },
  settings: {
    en: {
      about: 'Project name, document numbers and the review rules.',
      steps: [
        'Set the document number pattern used by new plans and reports.',
        'Choose who must review cases.',
        'Report templates and integrations are on their own tabs.',
      ],
    },
    th: {
      about: 'ชื่อโปรเจกต์ เลขที่เอกสาร และกฎการรีวิว',
      steps: [
        'ตั้งรูปแบบเลขที่เอกสารที่แผนและรายงานใหม่ใช้',
        'เลือกว่าใครต้องรีวิวเทสต์เคส',
        'เทมเพลตรายงานและการเชื่อมต่ออยู่ในแท็บของตัวเอง',
      ],
    },
  },
  templates: {
    en: {
      about: 'The controlled Excel forms that test reports are exported into.',
      steps: [
        'Upload the form once.',
        'Choose which template each kind of report uses.',
        'Export a report to check it matches the paper form.',
      ],
    },
    th: {
      about: 'ฟอร์ม Excel ควบคุมที่ใช้ส่งออกรายงานผลการทดสอบ',
      steps: [
        'อัปโหลดฟอร์มหนึ่งครั้ง',
        'เลือกว่ารายงานแต่ละชนิดใช้เทมเพลตไหน',
        'ส่งออกรายงานเพื่อตรวจว่าตรงกับฟอร์มกระดาษ',
      ],
    },
  },
  'defect-teams': {
    en: {
      about:
        'The teams that fix defects (App, Firmware …). Each has a lead and members; a defect assigned to the team goes to its lead first.',
      steps: [
        'Add a team, choose its lead and its members (developers, testers or leads of this project).',
        'On a defect press Assign…: pick the Fixing team (its lead becomes the assignee) or leave it empty.',
        'The lead hands the defect to a colleague in Assign…; the team members are listed first and the team stays on the defect.',
      ],
    },
    th: {
      about:
        'ทีมที่แก้ defect (App, Firmware …) แต่ละทีมมีหัวหน้าและสมาชิก defect ที่มอบหมายให้ทีมจะไปที่หัวหน้าก่อน',
      steps: [
        'เพิ่มทีม เลือกหัวหน้าและสมาชิก (developer, tester หรือ lead ของโปรเจกต์นี้)',
        'ที่ defect กด Assign… เลือกทีมที่แก้ (หัวหน้าทีมจะเป็นผู้รับผิดชอบให้เอง) หรือไม่เลือกทีมก็ได้',
        'หัวหน้าส่งต่อให้เพื่อนร่วมทีมใน Assign… ได้ สมาชิกทีมอยู่ต้นรายการ และทีมยังอยู่ที่ defect',
      ],
    },
  },
  integrations: {
    en: {
      about: 'Connect TMT to your issue tracker so defects and requirements can be linked.',
      steps: [
        'Enter the tracker address and an access token.',
        'Test the connection.',
        'Then report defects to the tracker from a run, or import requirements.',
      ],
    },
    th: {
      about: 'เชื่อม TMT กับตัวติดตามงาน เพื่อเชื่อม defect และข้อกำหนดเข้าด้วยกัน',
      steps: [
        'ใส่ที่อยู่ของตัวติดตามงานและโทเคนเข้าถึง',
        'ทดสอบการเชื่อมต่อ',
        'จากนั้นแจ้ง defect ไปยังตัวติดตามงานจากรอบทดสอบ หรือนำเข้าข้อกำหนดได้',
      ],
    },
  },
  devices: {
    en: {
      about:
        'The device library (models and versions) and the lab’s own units, phones and routers.',
      steps: [
        'Library: keep the models and versions the team picks from in test plans.',
        'Lab devices: register each unit and see who holds it now.',
        'Scan the QR sticker on a device to take or return it.',
      ],
    },
    th: {
      about: 'คลังอุปกรณ์ (รุ่นและเวอร์ชัน) และยูนิต มือถือ เราเตอร์ที่มีอยู่จริงในแล็บ',
      steps: [
        'คลัง: เก็บรุ่นและเวอร์ชันที่ทีมเลือกใช้ในแผนการทดสอบ',
        'เครื่องในแล็บ: ลงทะเบียนแต่ละเครื่องและดูว่าตอนนี้ใครถืออยู่',
        'สแกน QR ที่ติดบนอุปกรณ์เพื่อยืมหรือคืน',
      ],
    },
  },
  'device-stickers': {
    en: {
      about: 'A sheet of QR stickers for the lab devices.',
      steps: [
        'Print the sheet and stick one on each unit, phone or router.',
        'Scanning a sticker shows who holds the device.',
        'Set PUBLIC_URL on the server so phones can reach the address in the code.',
      ],
    },
    th: {
      about: 'แผ่นสติกเกอร์ QR สำหรับอุปกรณ์ในแล็บ',
      steps: [
        'พิมพ์แผ่นสติกเกอร์แล้วติดหนึ่งแผ่นที่ยูนิต มือถือ หรือเราเตอร์แต่ละเครื่อง',
        'สแกนสติกเกอร์เพื่อดูว่าใครถืออุปกรณ์นั้นอยู่',
        'ตั้งค่า PUBLIC_URL ที่เซิร์ฟเวอร์เพื่อให้มือถือเข้าถึงที่อยู่ใน QR ได้',
      ],
    },
  },
  stands: {
    en: {
      about:
        'Which AC model is on which stand, who has a stand booked and the requests to technicians.',
      steps: [
        'Book a stand for a time, or ask a technician to install or uninstall a model.',
        'Report a problem on a stand; the technicians are told.',
        'Scan the QR sticker on a stand to do the same from a phone.',
      ],
    },
    th: {
      about: 'แอร์รุ่นไหนติดอยู่สแตนด์ไหน ใครจองสแตนด์ไว้ และคำขอที่ส่งถึงช่าง',
      steps: [
        'จองสแตนด์ตามช่วงเวลา หรือขอให้ช่างติดตั้งหรือถอดแอร์',
        'แจ้งปัญหาที่สแตนด์ ช่างจะได้รับแจ้ง',
        'สแกน QR ที่ติดบนสแตนด์เพื่อทำสิ่งเดียวกันจากมือถือ',
      ],
    },
  },
  'stand-stickers': {
    en: {
      about: 'A sheet of QR stickers for the test stands.',
      steps: [
        'Print the sheet; the first sticker is for the lab entrance or a wall.',
        'Stick one on each stand.',
        'Set PUBLIC_URL on the server so phones can reach the address in the code.',
      ],
    },
    th: {
      about: 'แผ่นสติกเกอร์ QR สำหรับสแตนด์ทดสอบ',
      steps: [
        'พิมพ์แผ่นสติกเกอร์ แผ่นแรกใช้ติดหน้าห้องแล็บหรือที่ผนัง',
        'ติดหนึ่งแผ่นที่แต่ละสแตนด์',
        'ตั้งค่า PUBLIC_URL ที่เซิร์ฟเวอร์เพื่อให้มือถือเข้าถึงที่อยู่ใน QR ได้',
      ],
    },
  },
  catalog: {
    en: {
      about:
        'The AC models of the company, one list for all projects: where each is sold, whether it is new, current or discontinued, and whether the app supports it, and which of its classes (sizes) have their SW and EEPROM IDs recorded.',
      steps: [
        'The numbers at the top count all models and classes in use, whatever the filters are. Press one to list its models; it takes the place of the other filters. With some and with none open the models that miss an ID.',
        'App support says since which app version a model is supported, or for which one it is planned. Change it on the model page, or for several models on App support plan or Function support.',
        'Server features counts the features the server switches on: 2 of 4 on, 1 of 4 from 1.1.8 (an app version that is not out yet), off, or not recorded. A feature that is on for only a part of the classes or markets counts as on. The numbers are always over all markets of the model.',
        'Filter by market, gen, market status or app support. With several markets, a model sold in any of them is listed. + Filter › Server feature lists the models where one feature is on, will be on, is off or is not recorded.',
        'Know an ID but not the model? Type it in + Filter › SW/EEPROM. Each row then says which class has it, indoor or outdoor.',
        'A solid class has all four IDs, a dashed one does not. IDs missing lists those models.',
        'When requests to change SW/EEPROM IDs wait, Work to do counts them and each model has the pill Waiting for approval. Press the number, or the button of that name, to list these models, retired ones too.',
        'Click a model code to see its classes, its status and its history.',
        'Leads and managers add models, and keep the server features, functions and sizes in Manage lists. Function support shows the spec of all models.',
        'Import from Excel reads the spec workbook and shows every change first. A model the last file did not have keeps its data and gets a flag.',
        'Retired models are hidden. Show them with + Filter › Retired models.',
      ],
      note: 'Administrators and the leads and managers of any project can change the list. The server team changes only the server features, on the page of a model or in Function support. Everybody else reads it.',
    },
    th: {
      about:
        'รุ่นแอร์ทั้งหมด เป็นรายการเดียวที่ทุกโปรเจกต์ใช้ร่วมกัน ดูได้ว่าแต่ละรุ่นขายตลาดไหน เป็นรุ่นใหม่ ขายอยู่ หรือเลิกขาย แอปรองรับแล้วหรือยัง และคลาส (ขนาด) ไหนบันทึกเลข SW และ EEPROM ไว้แล้ว',
      steps: [
        'ตัวเลขด้านบนนับทุกรุ่นและทุกคลาสที่ใช้อยู่ ไม่ขึ้นกับตัวกรอง กดตัวเลขเพื่อดูรุ่นเหล่านั้น โดยแทนที่ตัวกรองอื่น ส่วน มีบางเลข และ ยังไม่มีเลข จะเปิดรายการรุ่นที่ยังขาดเลข',
        'รองรับในแอป บอกว่าแอปรองรับรุ่นนี้ตั้งแต่เวอร์ชันไหน หรือมีแผนในเวอร์ชันไหน เปลี่ยนได้ที่หน้ารุ่น หรือตั้งหลายรุ่นพร้อมกันที่หน้าแผนรองรับในแอปและหน้าการรองรับฟังก์ชัน',
        'ฟีเจอร์ฝั่งเซิร์ฟเวอร์ นับว่าเซิร์ฟเวอร์เปิดกี่ฟีเจอร์ เช่น เปิด 2 จาก 4, จะเปิด 1 จาก 4 ใน 1.1.8 (แอปเวอร์ชันที่ยังไม่ออก), ปิด หรือยังไม่มีข้อมูล ฟีเจอร์ที่เปิดเพียงบางคลาสหรือบางตลาดนับว่าเปิด และนับจากทุกตลาดของรุ่นเสมอ',
        'กรองตามตลาด Gen สถานะในตลาด หรือการรองรับในแอป ถ้าเลือกหลายตลาด จะแสดงรุ่นที่ขายในตลาดใดตลาดหนึ่ง ถ้าอยากรู้ว่าฟีเจอร์หนึ่งเปิด จะเปิด ปิด หรือยังไม่มีข้อมูลในรุ่นไหน ให้เลือกที่ + ตัวกรอง › ฟีเจอร์ฝั่งเซิร์ฟเวอร์',
        'รู้เลขแต่ไม่รู้รุ่น ให้ใส่เลขที่ + ตัวกรอง › SW/EEPROM แต่ละแถวจะบอกว่าพบที่คลาสไหน คอยล์เย็นหรือคอยล์ร้อน',
        'กรอบทึบคือคลาสที่มีครบ 4 เลข กรอบเส้นประคือยังขาดเลข ดูเฉพาะรุ่นเหล่านั้นได้ที่ ยังขาดเลข',
        'เมื่อมีคำขอแก้เลข SW/EEPROM รออยู่ งานที่ต้องทำ จะนับจำนวน และรุ่นนั้นมีป้าย รออนุมัติ กดตัวเลข หรือปุ่มชื่อเดียวกัน เพื่อดูเฉพาะรุ่นเหล่านี้ รวมรุ่นที่เลิกใช้แล้ว',
        'คลิกรหัสรุ่นเพื่อดูคลาส สถานะ และประวัติ',
        'หัวหน้าทีมและผู้จัดการเพิ่มรุ่น และดูแลรายการฟีเจอร์ฝั่งเซิร์ฟเวอร์ ฟังก์ชัน และขนาดได้ที่จัดการรายการ หน้าการรองรับฟังก์ชันแสดงสเปคของทุกรุ่น',
        'นำเข้าจาก Excel อ่านไฟล์สเปคและแสดงทุกการเปลี่ยนแปลงก่อน รุ่นที่ไม่มีในไฟล์ล่าสุดยังเก็บข้อมูลไว้และมีเครื่องหมายบอก',
        'รุ่นที่เลิกใช้แล้วจะถูกซ่อนไว้ ดูได้ที่ + ตัวกรอง › รุ่นที่เลิกใช้แล้ว',
      ],
      note: 'ผู้ดูแลระบบ และหัวหน้าทีมหรือผู้จัดการของโปรเจกต์ใดก็ได้แก้รายการนี้ได้ ทีม Server แก้ได้เฉพาะฟีเจอร์ฝั่งเซิร์ฟเวอร์ ที่หน้าของแต่ละรุ่นหรือหน้าการรองรับฟังก์ชัน คนอื่นอ่านได้อย่างเดียว',
    },
  },
  'catalog-functions': {
    en: {
      about:
        'Which unit functions each AC model has by its spec, and which features the server switches on for it, all models in one table.',
      steps: [
        'Choose Via app or Via remote to see that control path.',
        'Find models by code, Market or an SW/EEPROM ID, and functions by group or name.',
        'Press a function heading to show only some values, to sort by them, or to pin or hide the column. The number under the name says how many of the models shown have the function (Read/Write or Read only).',
        'View has the row height and the list of columns. The choice is kept in this browser.',
        'Press a cell to read both control paths and to open the function on the model page. Back returns to the same place in the table.',
        'With the keyboard: Tab enters the table, the arrow keys move, Enter opens a cell and Esc closes it.',
        'Tick two or more models and press Compare functions to see where their specs and server features differ; it starts with the app version chosen here. Tick box of the heading = the models shown. Ticked models stay ticked while a filter hides them, and after Back or a reload.',
        'If you can edit the catalog: tick models and press Edit spec to give several of them the same values. Choose the functions and their new values, check each change before and after, untick what must stay, and save. If somebody else saved first, nothing is saved and you check again.',
        'Set app support, beside it, gives the ticked models one new plan: supported since a version, planned for a version, not planned or not set. The panel shows the effect on each model before you save, also on ticked models that a filter hides.',
        'The columns From server come after the functions; View › Go to server columns takes you there. A value says since which app version the feature is on. + Filter › App version asks what is on in one version instead, and Market shows the values of these markets only. Press a value to see each class and market.',
        'The server team, leads and managers change a server value in the panel of the cell, or for all ticked models with Set server feature.',
      ],
      note: 'The function values are what the spec says, not test results. Edit one model on its page.',
    },
    th: {
      about:
        'แอร์แต่ละรุ่นรองรับฟังก์ชันอะไรตามสเปค และเซิร์ฟเวอร์เปิดฟีเจอร์อะไรให้บ้าง ดูทุกรุ่นในตารางเดียว',
      steps: [
        'เลือก ผ่านแอป หรือ ผ่านรีโมต เพื่อดูช่องทางนั้น',
        'ค้นหารุ่นด้วยรหัส ตลาด หรือเลข SW/EEPROM และค้นหาฟังก์ชันด้วยกลุ่มหรือชื่อ',
        'กดหัวคอลัมน์ฟังก์ชันเพื่อแสดงเฉพาะบางค่า เรียงตามค่า ตรึงหรือซ่อนคอลัมน์ ตัวเลขใต้ชื่อคือจำนวนรุ่นที่แสดงอยู่ซึ่งมีฟังก์ชันนี้ (อ่านและสั่งได้ หรืออ่านได้อย่างเดียว)',
        'ปุ่ม มุมมอง มีความสูงของแถวและรายการคอลัมน์ ค่าที่เลือกจำไว้ในเบราว์เซอร์นี้',
        'กดช่องเพื่ออ่านค่าทั้งสองช่องทาง และเปิดฟังก์ชันนั้นในหน้ารุ่น กด Back แล้วกลับมาที่เดิมในตาราง',
        'ใช้คีย์บอร์ด: กด Tab เข้าตาราง ปุ่มลูกศรเลื่อน กด Enter เปิดช่อง และ Esc ปิด',
        'ติ๊กเลือกตั้งแต่สองรุ่นแล้วกด เทียบฟังก์ชัน เพื่อดูว่าสเปคและฟีเจอร์ฝั่งเซิร์ฟเวอร์ต่างกันตรงไหน โดยเริ่มที่แอปเวอร์ชันที่เลือกไว้ในหน้านี้ ช่องติ๊กที่หัวตารางหมายถึงรุ่นที่แสดงอยู่ รุ่นที่ติ๊กไว้ยังถูกเลือกแม้ตัวกรองจะซ่อน กด Back หรือโหลดหน้าใหม่',
        'ถ้าแก้รายการรุ่นได้: ติ๊กเลือกรุ่นแล้วกด แก้ไขสเปค เพื่อกำหนดค่าเดียวกันให้หลายรุ่น เลือกฟังก์ชันและค่าใหม่ ตรวจค่าเดิมกับค่าใหม่ทีละรายการ เอาเครื่องหมายออกหน้าค่าที่ต้องการคงเดิม แล้วบันทึก ถ้ามีคนอื่นบันทึกไปก่อน ระบบจะไม่บันทึกและให้ตรวจอีกครั้ง',
        'ปุ่ม ตั้งการรองรับในแอป ที่อยู่ข้างกัน ตั้งแผนใหม่แผนเดียวให้ทุกรุ่นที่ติ๊กไว้ คือ รองรับตั้งแต่เวอร์ชันหนึ่ง มีแผนในเวอร์ชันหนึ่ง ไม่อยู่ในแผน หรือยังไม่ระบุ หน้าต่างแสดงผลกับแต่ละรุ่นก่อนบันทึก รวมรุ่นที่ติ๊กไว้แต่ตัวกรองซ่อนอยู่',
        'คอลัมน์ จากเซิร์ฟเวอร์ อยู่ต่อจากฟังก์ชัน กด มุมมอง › ไปที่คอลัมน์เซิร์ฟเวอร์ เพื่อเลื่อนไปดู ค่าในช่องบอกว่าฟีเจอร์เปิดตั้งแต่แอปเวอร์ชันไหน ถ้าอยากรู้ว่าเวอร์ชันหนึ่งเปิดอะไรบ้าง ให้เลือกที่ + ตัวกรอง › แอปเวอร์ชัน ส่วนตัวกรองตลาดจะแสดงเฉพาะค่าของตลาดเหล่านั้น กดที่ค่าเพื่อดูแต่ละคลาสและตลาด',
        'ทีม Server หัวหน้าทีม และผู้จัดการแก้ค่าได้ในหน้าต่างของช่องนั้น หรือตั้งให้ทุกรุ่นที่ติ๊กไว้ด้วย ตั้งฟีเจอร์ฝั่งเซิร์ฟเวอร์',
      ],
      note: 'ค่าของฟังก์ชันคือค่าตามสเปค ไม่ใช่ผลทดสอบ แก้ทีละรุ่นได้ที่หน้ารุ่น',
    },
  },
  'catalog-app-support': {
    en: {
      about:
        'Which AC models the app supports already, and in which app version the others are planned. Every model in use stands in exactly one column.',
      steps: [
        'Supported holds all released versions. Then comes one column per version that is still to come, then Not planned and Not set (nobody has decided yet).',
        'Search by model or class code, press a quick view, or filter by Market, Market status and Gen. The numbers follow the search and the filters, and the address keeps them, so you can send the link.',
        'App versions has the list of versions with their planned and real release dates.',
        'If you can edit the catalog: press Change plan or Choose version on a card. In Supported it is in the card menu. A change of a plan that is set needs a reason; the first plan does not.',
        'When a version is out, its models do not become Supported by themselves. Press Confirm support on a card, or Confirm all for the cards that are shown. Move a model that missed the version with Change plan.',
        'Tick several models and press Set app support to give them one new plan. The panel shows what changes for each model before you save. Ticked models stay ticked while a filter hides them.',
      ],
      note: 'The plan is one value for the whole model, not for a class or a market. Not set means that nobody has decided, which is not the same as Not planned.',
    },
    th: {
      about:
        'แอปรองรับรุ่นแอร์ใดแล้ว และรุ่นที่เหลือวางแผนไว้ในเวอร์ชันใดของแอป ทุกรุ่นที่ใช้อยู่จะอยู่ในคอลัมน์เดียวเท่านั้น',
      steps: [
        'คอลัมน์ รองรับแล้ว รวมทุกเวอร์ชันที่ออกแล้ว ถัดไปเป็นเวอร์ชันที่กำลังจะออก เวอร์ชันละคอลัมน์ แล้วจึงเป็น ไม่อยู่ในแผน และ ยังไม่ระบุ (ยังไม่มีใครตัดสินใจ)',
        'ค้นหาด้วยรหัสรุ่นหรือรหัสคลาส กดมุมมองด่วน หรือกรองตามตลาด สถานะในตลาด และ Gen ตัวเลขจะเปลี่ยนตามการค้นหาและตัวกรอง และเก็บไว้ในลิงก์ของหน้า จึงส่งลิงก์ต่อได้',
        'ปุ่ม เวอร์ชันของแอป มีรายการเวอร์ชันพร้อมกำหนดออกและวันที่ออกจริง',
        'ถ้าแก้รายการรุ่นได้: กด เปลี่ยนแผน หรือ เลือกเวอร์ชัน บนการ์ด ส่วนในคอลัมน์ รองรับแล้ว อยู่ในเมนูของการ์ด การเปลี่ยนแผนที่ตั้งไว้แล้วต้องใส่เหตุผล แผนแรกไม่ต้องใส่',
        'เมื่อเวอร์ชันออกแล้ว ระบบไม่เปลี่ยนรุ่นเป็นรองรับแล้วให้เอง กด ยืนยันว่ารองรับแล้ว บนการ์ด หรือปุ่ม ยืนยันทั้ง … รุ่น ที่หัวคอลัมน์ สำหรับการ์ดที่แสดงอยู่ รุ่นที่ไม่ทันเวอร์ชันนั้นให้ย้ายด้วย เปลี่ยนแผน',
        'ติ๊กเลือกหลายรุ่นแล้วกด ตั้งการรองรับในแอป เพื่อตั้งแผนใหม่แผนเดียวให้ทุกรุ่น หน้าต่างจะแสดงว่าแต่ละรุ่นเปลี่ยนอย่างไรก่อนบันทึก รุ่นที่ติ๊กไว้ยังถูกเลือกแม้ตัวกรองจะซ่อน',
      ],
      note: 'แผนเป็นค่าเดียวของทั้งรุ่น ไม่แยกตามคลาสหรือตลาด ยังไม่ระบุ หมายถึงยังไม่มีใครตัดสินใจ ซึ่งไม่เหมือนกับ ไม่อยู่ในแผน',
    },
  },
  'catalog-compare': {
    en: {
      about:
        'Which units share an indoor SW number, how their other IDs and their functions differ, and what test runs already tested. A unit is a class in use with the set it uses now.',
      steps: [
        'Find a unit by its class code, its model code or an SW number. + Filter has Model, Market and SW/EEPROM.',
        'Units with the same indoor SW number stand together. The others are compared with the first one, the unit with the most IDs recorded.',
        'Under each ID: Same, Different or Not recorded. Cannot be compared means that only the first unit has no ID there.',
        'The line of a group counts the functions of the spec, app and remote together. Compare functions shows them one by one.',
        'A filter hides units, not facts: the group keeps its full count and its line, and the first unit stays as Compared with.',
        'Units without an indoor SW number are in no group. Open the line above the table to see their codes.',
        'Tested before names the newest run that recorded the unit with the set it uses now and has a case that is OK, OK with condition or NG; and n more opens the others. What it says is about test cases. A run of another project has its evidence number and no link.',
        'Not tested yet, also the button above the table, means no such run with the current set. A test with a previous set is named below it.',
        'Waiting for approval under an ID is what a tester says is right. It counts for nothing until a lead or manager approves it.',
      ],
      note: 'The spec belongs to the model, so units of one model never differ in their functions. The values are what the spec says, not test results.',
    },
    th: {
      about:
        'ดูว่าเครื่องใดใช้เลข SW คอยล์เย็นเดียวกัน และเลขอื่นกับฟังก์ชันต่างกันตรงไหน เครื่องคือคลาสที่ใช้งานอยู่กับชุดเลขที่ใช้ตอนนี้',
      steps: [
        'ค้นหาเครื่องด้วยรหัสคลาส รหัสรุ่น หรือเลข SW ปุ่ม + ตัวกรอง มีรุ่น ตลาด และ SW/EEPROM',
        'เครื่องที่ใช้เลข SW คอยล์เย็นเดียวกันอยู่ด้วยกัน เครื่องอื่นในกลุ่มเทียบกับเครื่องแรก คือเครื่องที่มีเลขครบที่สุด',
        'ใต้แต่ละเลขบอกว่า เหมือนกัน ต่างกัน หรือยังไม่มีข้อมูล ส่วน เทียบไม่ได้ คือมีแต่เครื่องแรกที่ยังไม่มีเลขตรงนั้น',
        'บรรทัดของกลุ่มนับฟังก์ชันตามสเปค ผ่านแอปและรีโมตรวมกัน กด เทียบฟังก์ชัน เพื่อดูทีละฟังก์ชัน',
        'ตัวกรองซ่อนเครื่อง แต่ไม่เปลี่ยนข้อเท็จจริง กลุ่มยังบอกจำนวนเต็มและบรรทัดเดิม และเครื่องแรกยังแสดงเป็น เทียบกับเครื่องนี้',
        'เครื่องที่ไม่มีเลข SW คอยล์เย็นไม่อยู่ในกลุ่มใด เปิดบรรทัดเหนือตารางเพื่อดูรหัส',
        'คอลัมน์ เคยทดสอบแล้ว บอกรอบการทดสอบล่าสุดที่บันทึกเครื่องนี้ด้วยชุดเลขที่ใช้ตอนนี้ และมีเคสที่ OK, OK แบบมีเงื่อนไข หรือ NG อย่างน้อยหนึ่งเคส กด และอีก … เพื่อดูรอบอื่น ข้อความใต้รอบพูดถึงผลของเคส รอบของโปรเจกต์อื่นแสดงเลขหลักฐานและไม่มีลิงก์',
        'ยังไม่เคยทดสอบ (มีปุ่มเหนือตารางด้วย) คือยังไม่มีรอบแบบนั้นด้วยชุดปัจจุบัน ถ้าเคยทดสอบด้วยชุดก่อนหน้าจะบอกไว้ข้างใต้',
        'รออนุมัติ ใต้เลข คือเลขที่ผู้ทดสอบเสนอว่าถูก ยังไม่มีผลจนกว่าหัวหน้าทีมหรือผู้จัดการจะอนุมัติ',
      ],
      note: 'สเปคเป็นของรุ่น เครื่องของรุ่นเดียวกันจึงมีฟังก์ชันไม่ต่างกัน ค่าที่แสดงคือค่าตามสเปค ไม่ใช่ผลทดสอบ',
    },
  },
  'catalog-compare-functions': {
    en: {
      about:
        'The functions of two or more units or models side by side, by their spec, and the features the server switches on for them. Opened from a group of Compare SW/EEPROM or from models ticked in Function support.',
      steps: [
        'Only differences comes first. Switch to all functions to see the others too.',
        'Choose Via app or Via remote. The number on each is how many functions differ there.',
        'Different: two known values are not the same. Cannot be compared: a value is not known. Same: all values are known and equal.',
        'The last lines count the functions, for the chosen control path and for app and remote together. The second is the line of the group.',
        'From server is the last group. Choose the app version to compare; at first it is the next one that is not out yet. The last lines and the numbers of the buttons do not count these features.',
        'A server feature is compared by whether it is on for each unit in the markets of that unit, so a unit for TH and one for VN with the feature on are the same. In part, for example TH only, differs from On and from Off. If a value is missing for a class or a market, it cannot be compared.',
        '“Off, on from 1.1.8” means that the feature starts in a later version than the chosen one; nobody switched it off.',
        'With more units than fit, scroll sideways; the function names stay in place.',
        'The address opens the same comparison again, so you can send it to somebody.',
      ],
      note: 'The spec belongs to the model, so the functions of units of one model never differ here; their server features can. The function values are what the spec says, not test results.',
    },
    th: {
      about:
        'เทียบฟังก์ชันตามสเปค และฟีเจอร์ที่เซิร์ฟเวอร์เปิดให้ ของเครื่องหรือรุ่นตั้งแต่สองรายการขึ้นไป เปิดจากกลุ่มในหน้าเทียบ SW/EEPROM หรือจากรุ่นที่ติ๊กไว้ในหน้าการรองรับฟังก์ชัน',
      steps: [
        'แสดงเฉพาะที่ต่างกันก่อน สลับไปดูทุกฟังก์ชันได้',
        'เลือก ผ่านแอป หรือ ผ่านรีโมต ตัวเลขคือจำนวนฟังก์ชันที่ต่างกันในช่องทางนั้น',
        'ต่างกัน คือมีค่าที่ทราบสองค่าไม่ตรงกัน เทียบไม่ได้ คือมีค่าที่ยังไม่ทราบ เหมือนกัน คือทราบทุกค่าและตรงกัน',
        'บรรทัดท้ายนับจำนวนฟังก์ชัน ทั้งช่องทางที่เลือก และแอปกับรีโมตรวมกัน บรรทัดหลังคือบรรทัดเดียวกับของกลุ่ม',
        'กลุ่มสุดท้ายคือ จากเซิร์ฟเวอร์ เลือกแอปเวอร์ชันที่จะเทียบได้ เริ่มต้นเป็นเวอร์ชันถัดไปที่ยังไม่ออก บรรทัดท้ายและตัวเลขบนปุ่มไม่นับฟีเจอร์เหล่านี้',
        'ฟีเจอร์ฝั่งเซิร์ฟเวอร์เทียบจากการเปิดหรือปิดในตลาดของเครื่องนั้นเอง เครื่องของ TH กับเครื่องของ VN ที่เปิดทั้งคู่จึงเหมือนกัน ถ้าเปิดบางส่วน เช่น เฉพาะ TH ถือว่าต่างจากเปิดและต่างจากปิด ถ้ายังไม่มีข้อมูลของบางคลาสหรือบางตลาดจะเทียบไม่ได้',
        '“ปิด จะเปิดตั้งแต่ 1.1.8” คือฟีเจอร์เริ่มเปิดหลังเวอร์ชันที่เลือก ไม่ใช่มีคนกำหนดว่าปิด',
        'ถ้ามีเครื่องมากกว่าที่จอแสดงได้ ให้เลื่อนไปด้านข้าง ชื่อฟังก์ชันจะอยู่กับที่',
        'ลิงก์ของหน้านี้เปิดการเทียบเดิมได้อีก จึงส่งให้คนอื่นได้',
      ],
      note: 'สเปคเป็นของรุ่น ฟังก์ชันของเครื่องรุ่นเดียวกันจึงไม่ต่างกันในหน้านี้ แต่ฟีเจอร์ฝั่งเซิร์ฟเวอร์ต่างกันได้ ค่าของฟังก์ชันคือค่าตามสเปค ไม่ใช่ผลทดสอบ',
    },
  },
  'catalog-import': {
    en: {
      about:
        'Reads the AC spec workbook and shows what it changes before anything is saved: models, spec and the indoor SW and EEPROM IDs.',
      steps: [
        'Upload: drop the .xlsx file. TMT compares it with the catalog and keeps no copy.',
        'Check: answer what is still open. Confirm import waits until every question has an answer, and says how many are open.',
        'A first import asks which class the IDs of each model belong to. Tick several models and use Fill in, or leave the IDs out.',
        'An ID that differs: keep it, record a new set from a date, or correct a wrong record with a reason.',
        'A column TMT does not know: Add makes a new function, Same as reads it as a function you have, Ignore leaves it out. The next import remembers it.',
        'Read the warnings. A blank cell keeps the value there is; Set to not known clears it.',
        'Done: see what was imported. Every change is in History with the file name.',
      ],
      note: 'Your choices stay in this browser until you confirm or cancel. After a reload, choose the same file again. If somebody changes the catalog meanwhile, the file is checked again and only what no longer fits is asked again.',
    },
    th: {
      about:
        'อ่านไฟล์สเปคแอร์ แล้วแสดงว่ามีอะไรเปลี่ยนก่อนบันทึก ทั้งรุ่น สเปค และเลข SW กับ EEPROM ของคอยล์เย็น',
      steps: [
        'อัปโหลด: ลากไฟล์ .xlsx มาวาง TMT จะเทียบกับข้อมูลในระบบ และไม่เก็บสำเนาไฟล์',
        'ตรวจสอบ: ตอบข้อที่ยังค้าง ปุ่มยืนยันนำเข้ากดได้เมื่อตอบครบ และบอกว่าเหลือกี่ข้อ',
        'การนำเข้าครั้งแรกจะถามว่าเลขของแต่ละรุ่นเป็นของคลาสไหน ติ๊กหลายรุ่นแล้วกดใส่คลาสได้ หรือเลือกไม่นำเลขเข้า',
        'เลขที่ต่างจากเดิม: ใช้เลขเดิม เพิ่มเป็นชุดใหม่ตามวันที่เริ่มใช้ หรือแก้เลขที่บันทึกผิดพร้อมเหตุผล',
        'คอลัมน์ที่ TMT ไม่รู้จัก: เพิ่ม คือสร้างฟังก์ชันใหม่ เหมือนกับ คืออ่านเป็นฟังก์ชันที่มีอยู่ ไม่ใช้ คือไม่นำเข้า ครั้งต่อไประบบจะจำไว้',
        'อ่านคำเตือน ช่องที่ว่างในไฟล์จะใช้ค่าเดิม ถ้าต้องการล้างค่าให้กดเปลี่ยนเป็นไม่ทราบ',
        'เสร็จ: ดูสิ่งที่นำเข้า ทุกการเปลี่ยนแปลงอยู่ในประวัติพร้อมชื่อไฟล์',
      ],
      note: 'ตัวเลือกของคุณเก็บไว้ในเบราว์เซอร์นี้จนกว่าจะยืนยันหรือยกเลิก ถ้าโหลดหน้าใหม่ให้เลือกไฟล์เดิมอีกครั้ง ถ้ามีคนแก้ข้อมูลระหว่างนั้น ระบบจะตรวจไฟล์ใหม่และถามเฉพาะข้อที่ใช้ไม่ได้แล้ว',
    },
  },
  'catalog-imports': {
    en: {
      about: 'Every confirmed import of the AC spec workbook, newest first.',
      steps: [
        'Click a file name to see what that import changed, its warnings and who confirmed it.',
        'Open a model from there to see its History with the same file name.',
        'Leads and managers start a new one with Import from Excel.',
      ],
      note: 'TMT keeps the name of the file and what changed, not the file. An import cannot be undone as a whole.',
    },
    th: {
      about: 'การนำเข้าไฟล์สเปคแอร์ทุกครั้งที่ยืนยันแล้ว ใหม่ที่สุดอยู่บนสุด',
      steps: [
        'คลิกชื่อไฟล์เพื่อดูว่าครั้งนั้นเปลี่ยนอะไร มีคำเตือนอะไร และใครยืนยัน',
        'เปิดหน้ารุ่นจากตรงนั้นเพื่อดูประวัติที่มีชื่อไฟล์เดียวกัน',
        'หัวหน้าทีมและผู้จัดการเริ่มนำเข้าใหม่ได้ที่นำเข้าจาก Excel',
      ],
      note: 'TMT เก็บชื่อไฟล์และสิ่งที่เปลี่ยน ไม่เก็บตัวไฟล์ และย้อนการนำเข้าทั้งไฟล์ไม่ได้',
    },
  },
  'catalog-model': {
    en: {
      about:
        'One AC model: its classes with their SW and EEPROM IDs, its market status, its server features and every change made to it.',
      steps: [
        'Functions: what the spec says for this model, through the app and through the remote. Search a function, or close a group.',
        'Edit spec: choose the values, then Save. Changes are kept in this browser until you save or cancel.',
        'Classes: add a class for each size. A class has the market status of the model unless you set its own.',
        'Under the source of a set, Tested in names the runs with a case that is OK, OK with condition or NG. Used in n runs, at the top, lists every run that names a class of the model, tested or not; a model or class that runs name cannot be deleted.',
        'Record IDs saves the four IDs of a class. When the unit gets other IDs, Add new set keeps the old set as the previous one.',
        'Correct an ID is only for a wrong record, also of a previous set. It needs a reason and stays in History.',
        'Testers propose instead: Propose a correction or Propose a new set, in the menu of a class. The request waits under the class until a lead or manager decides, and the recorded IDs stay in use meanwhile.',
        'A correction moves the runs of the corrected classes to the right set. Each run keeps the IDs as they were read. Back to Develop makes the runs of the set Develop too, and Change to Final changes no run.',
        'Change to Final keeps the four IDs. List what changed in the unit and decide for each point: Test again or No new test. It counts for every class that uses the set.',
        'Open a class to read since when its set is Final and what was decided. Edit change points and Back to Develop are in the menu and need a reason.',
        'The reference class is the one whose indoor IDs the workbook has. An import compares its IDs with it. Set or change it in the menu of a class.',
        'Status and app plan: see which classes differ from the model, whether the app supports the model or in which version it is planned, and every change of that plan on the timeline and in the table.',
        'If you can edit the catalog: press Change plan (Choose version while nothing is set). The first plan and the confirm need no reason, every other change does. If somebody else saved first, nothing is saved and what you typed stays.',
        'App versions, on the App support card, lists the versions with their planned and real release dates. Editors add, change and retire them there. A new planned date needs a reason and applies to every model planned for that version.',
        'When the planned version is out, press Confirm support once the app really supports the model. Releasing a version confirms nothing by itself.',
        'The plan of all models is on App support plan in the menu. There you can also change or confirm several models at once.',
        'Server features: for which classes each feature is on, and from which app version. Off means somebody switched it off; Not recorded means nobody has entered a value.',
        'A value counts for all markets. Set for one market, in the edit panel, gives one market its own value. Show values for only changes what you see.',
        'The server team, leads and managers edit server features. Choose the values, read what will change, then Save. No approval is needed, and unsaved changes stay in this browser.',
        'History: who changed what and when, with the values before and after, the change points and the reason. The buttons above it show one kind of change; filter it by class too.',
        'Retire takes a model or class out of the pick lists. Its data stays and it can be restored.',
      ],
      note: 'Discontinued means no longer sold. Retired means no longer used in TMT. They are separate.',
    },
    th: {
      about:
        'ข้อมูลแอร์หนึ่งรุ่น: คลาสและเลข SW กับ EEPROM สถานะในตลาด ฟีเจอร์ฝั่งเซิร์ฟเวอร์ และการแก้ไขทุกครั้ง',
      steps: [
        'ฟังก์ชัน: สเปคของรุ่นนี้ ทั้งการสั่งผ่านแอปและผ่านรีโมต ค้นหาฟังก์ชัน หรือปิดกลุ่มได้',
        'แก้ไขสเปค: เลือกค่าแล้วกดบันทึก การแก้ไขเก็บไว้ในเบราว์เซอร์นี้จนกว่าจะบันทึกหรือยกเลิก',
        'คลาส: เพิ่มคลาสตามขนาด คลาสใช้สถานะในตลาดตามรุ่น เว้นแต่จะกำหนดเฉพาะคลาส',
        'ใต้ที่มาของแต่ละชุด ทดสอบใน บอกรอบที่มีเคส OK, OK แบบมีเงื่อนไข หรือ NG ส่วน ใช้ใน … รอบทดสอบ ด้านบน แสดงทุกรอบที่ระบุคลาสของรุ่นนี้ ไม่ว่าทดสอบแล้วหรือยัง รุ่นหรือคลาสที่มีรอบระบุอยู่จะลบไม่ได้',
        'บันทึกเลข ใช้บันทึก 4 เลขของคลาส เมื่อเครื่องเปลี่ยนไปใช้เลขอื่น ให้เพิ่มชุดใหม่ ชุดเดิมจะเป็นชุดก่อนหน้า',
        'แก้เลขที่ผิด ใช้เมื่อบันทึกผิดเท่านั้น แก้ชุดก่อนหน้าได้ด้วย ต้องใส่เหตุผล และเก็บไว้ในประวัติ',
        'ผู้ทดสอบใช้วิธีเสนอแทน: เสนอแก้เลข หรือเสนอชุดใหม่ ในเมนูของคลาส คำขอจะรออยู่ใต้คลาสจนกว่าหัวหน้าทีมหรือผู้จัดการจะตัดสิน ระหว่างนี้ยังใช้เลขที่บันทึกไว้',
        'เมื่อแก้เลขที่ผิด รอบการทดสอบของคลาสที่แก้จะผูกกับชุดที่ถูก แต่ละรอบยังเก็บเลขตามที่อ่านไว้ กลับเป็น Develop ทำให้รอบของชุดนั้นเป็น Develop ด้วย ส่วนเปลี่ยนเป็น Final ไม่เปลี่ยนรอบใด',
        'เปลี่ยนเป็น Final โดยเลขทั้ง 4 คงเดิม ใส่สิ่งที่เปลี่ยนในเครื่อง แล้วเลือกแต่ละจุดว่าต้องทดสอบใหม่หรือไม่ มีผลกับทุกคลาสที่ใช้ชุดนี้',
        'เปิดดูคลาสเพื่ออ่านว่าชุดเป็น Final ตั้งแต่เมื่อไหร่ และตัดสินไว้อย่างไร แก้จุดเปลี่ยน และกลับเป็น Develop อยู่ในเมนู ต้องใส่เหตุผล',
        'คลาสอ้างอิง คือคลาสที่ไฟล์ Excel มีเลขคอยล์เย็น ตอนนำเข้าจะเทียบเลขกับคลาสนี้ ตั้งหรือเปลี่ยนได้ที่เมนูของคลาส',
        'สถานะและแผนแอป: ดูว่าคลาสไหนต่างจากรุ่น แอปรองรับรุ่นนี้แล้วหรือมีแผนในเวอร์ชันไหน และการเปลี่ยนแผนทุกครั้งบนเส้นเวลากับในตาราง',
        'ถ้าแก้รายการรุ่นได้: กด เปลี่ยนแผน (หรือ เลือกเวอร์ชัน เมื่อยังไม่ระบุ) แผนแรกกับการยืนยันไม่ต้องใส่เหตุผล การเปลี่ยนอย่างอื่นต้องใส่ ถ้ามีคนอื่นบันทึกไปก่อน ระบบจะไม่บันทึกและค่าที่พิมพ์ไว้ยังอยู่',
        'เวอร์ชันของแอป ในการ์ดรองรับในแอป แสดงทุกเวอร์ชันพร้อมกำหนดออกและวันที่ออกจริง ผู้ที่แก้รายการรุ่นได้เพิ่ม แก้ไข และเลิกใช้เวอร์ชันที่นี่ การเปลี่ยนกำหนดออกต้องใส่เหตุผล และมีผลกับทุกรุ่นที่วางแผนไว้ในเวอร์ชันนั้น',
        'เมื่อเวอร์ชันที่วางแผนไว้ออกแล้ว ให้กด ยืนยันว่ารองรับแล้ว เมื่อแอปรองรับรุ่นนี้จริง การออกเวอร์ชันไม่ยืนยันให้เอง',
        'แผนของทุกรุ่นอยู่ที่เมนู แผนรองรับในแอป ซึ่งเปลี่ยนแผนหรือยืนยันหลายรุ่นพร้อมกันได้',
        'ฟีเจอร์ฝั่งเซิร์ฟเวอร์: แต่ละฟีเจอร์เปิดกับคลาสไหน ตั้งแต่แอปเวอร์ชันไหน “ปิด” คือมีคนกำหนดว่าปิด ส่วน “ยังไม่มีข้อมูล” คือยังไม่มีใครกรอกค่า',
        'ค่าหนึ่งค่าใช้กับทุกตลาด ถ้าตลาดหนึ่งต่างออกไป ให้กด ตั้งค่าเฉพาะบางตลาด ในหน้าต่างแก้ไข ส่วน แสดงค่าของ เปลี่ยนเฉพาะสิ่งที่เห็น',
        'ทีม Server หัวหน้าทีม และผู้จัดการแก้ฟีเจอร์ฝั่งเซิร์ฟเวอร์ได้ เลือกค่า ดูว่าอะไรจะเปลี่ยน แล้วกดบันทึก ไม่ต้องรออนุมัติ สิ่งที่ยังไม่บันทึกจะเก็บไว้ในเบราว์เซอร์นี้',
        'ประวัติ: ใครแก้อะไร เมื่อไหร่ พร้อมค่าก่อนและหลัง จุดเปลี่ยน และเหตุผล ปุ่มด้านบนใช้ดูเฉพาะชนิดการแก้ไข และกรองตามคลาสได้',
        'เลิกใช้ คือนำรุ่นหรือคลาสออกจากรายการให้เลือก ข้อมูลยังอยู่และนำกลับมาใช้ได้',
      ],
      note: 'เลิกขาย หมายถึงไม่ขายในตลาดแล้ว ส่วนเลิกใช้ หมายถึงไม่ใช้ใน TMT แล้ว เป็นคนละเรื่องกัน',
    },
  },
  'catalog-approvals': {
    en: {
      about:
        'Requests of testers to change the SW/EEPROM IDs of a class. Nothing changes in the catalog until a lead or manager approves.',
      steps: [
        'Waiting for approval shows what is still open, Decided what was approved, rejected or withdrawn, and My proposals what you sent.',
        'Open a request to see the recorded ID beside the right one, the run it was read in, and exactly what an approval would do.',
        'Leads and managers of any project decide. Approve saves the change at once; Reject needs a reason, which the sender reads.',
        'What happened: the unit has a new set, or the recorded ID is wrong. Change the answer when the tester chose the other one by mistake.',
        'Edit before approving opens the IDs, the start date and the label. Tick other classes when they have the same wrong record.',
        'A unit read before the current set started is saved as an earlier set: it ends where the next one starts, and the current set stays.',
        'If somebody else changed the record first, nothing is saved. What you typed stays, and you look at the new record before you approve.',
        'You can withdraw your own request while it waits. A decided request cannot be changed; send a new one.',
        'When somebody else read a unit with the same IDs, the request belongs to both runs and you cannot withdraw it alone. Read your own run again instead. If a run is in a completed plan, its unit cannot be read again.',
        'To propose a change, open the class on its model page and use its menu, or record the unit in a test run.',
      ],
      note: 'A request read in another project shows the run code, the test date and the app version, but not the project, the plan or the run page. Only leads, managers and admins also see who sent it and the note.',
    },
    th: {
      about:
        'คำขอของผู้ทดสอบให้เปลี่ยนเลข SW/EEPROM ของคลาส ข้อมูลรุ่นจะไม่เปลี่ยนจนกว่าหัวหน้าทีมหรือผู้จัดการจะอนุมัติ',
      steps: [
        'รออนุมัติ คือคำขอที่ยังค้างอยู่ ตัดสินแล้ว คือคำขอที่อนุมัติ ปฏิเสธ หรือถอนไปแล้ว ส่วนคำขอของฉัน คือคำขอที่คุณส่งเอง',
        'เปิดคำขอเพื่อดูเลขที่บันทึกไว้คู่กับเลขที่ถูก รอบการทดสอบที่อ่านเลขมา และสิ่งที่จะเกิดขึ้นถ้าอนุมัติ',
        'หัวหน้าทีมและผู้จัดการของโปรเจกต์ใดก็ได้เป็นผู้ตัดสิน อนุมัติแล้วบันทึกทันที ถ้าปฏิเสธต้องใส่เหตุผล ซึ่งผู้ส่งจะอ่านได้',
        'เกิดอะไรขึ้น: เครื่องนี้ใช้เลขชุดใหม่ หรือเลขที่บันทึกไว้ผิด เปลี่ยนคำตอบได้ถ้าผู้ทดสอบเลือกผิดข้อ',
        'แก้ไขก่อนอนุมัติ ใช้แก้เลข วันเริ่ม และป้ายของชุด ถ้าคลาสอื่นบันทึกผิดเหมือนกันให้ติ๊กเลือกด้วย',
        'เครื่องที่อ่านเลขก่อนวันที่ชุดปัจจุบันเริ่มใช้ จะบันทึกเป็นชุดก่อนหน้า สิ้นสุดตรงวันเริ่มของชุดถัดไป และชุดปัจจุบันไม่เปลี่ยน',
        'ถ้ามีคนอื่นแก้ข้อมูลไปก่อน ระบบจะไม่บันทึก สิ่งที่พิมพ์ไว้ยังอยู่ และให้คุณดูข้อมูลใหม่ก่อนอนุมัติ',
        'ถอนคำขอของตัวเองได้ระหว่างรออนุมัติ คำขอที่ตัดสินแล้วแก้ไม่ได้ ให้ส่งคำขอใหม่',
        'ถ้ามีคนอื่นอ่านเลขชุดเดียวกัน คำขอจะเป็นของทั้งสองรอบและคุณถอนคนเดียวไม่ได้ ให้อ่านเลขใหม่ในรอบของคุณแทน ถ้าแผนของรอบเสร็จแล้วจะอ่านเลขใหม่ไม่ได้อีก',
        'ถ้าต้องการเสนอแก้ข้อมูล ให้เปิดคลาสในหน้ารุ่นแล้วใช้เมนูของคลาส หรือบันทึกเครื่องในรอบการทดสอบ',
      ],
      note: 'คำขอที่อ่านเลขในโปรเจกต์อื่นจะแสดงรหัสรอบการทดสอบ วันที่ทดสอบ และเวอร์ชันแอป แต่ไม่แสดงโปรเจกต์ แผน และหน้ารอบการทดสอบ ส่วนหัวหน้าทีม ผู้จัดการ และผู้ดูแลระบบยังเห็นชื่อผู้ส่งและหมายเหตุ',
    },
  },
  notifications: {
    en: {
      about:
        'Runs given to you, due dates, fixes to retest, changed requirements, report reviews and decisions on model data.',
      steps: [
        'Open a notification to go to the item. The answer to a unit you read opens the request or your run.',
        'Mark one or all as read.',
        'Filter to see only what is unread.',
      ],
    },
    th: {
      about:
        'งานที่ได้รับมอบหมาย กำหนดส่ง defect ที่รอทดสอบซ้ำ ข้อกำหนดที่เปลี่ยน การรีวิวรายงาน และผลอนุมัติข้อมูลรุ่น',
      steps: [
        'เปิดการแจ้งเตือนเพื่อไปยังรายการนั้น คำตอบของเครื่องที่คุณอ่านจะเปิดคำขอหรือรอบของคุณ',
        'ทำเครื่องหมายว่าอ่านแล้วทีละรายการหรือทั้งหมด',
        'กรองเพื่อดูเฉพาะที่ยังไม่อ่าน',
      ],
    },
  },
  'api-tokens': {
    en: {
      about:
        'Personal tokens for scripts and CI pipelines. A token acts as you, with your project roles.',
      steps: [
        'Create a token and choose how long it lasts.',
        'Copy it at once; it is shown only one time.',
        'Revoke a token you no longer use.',
      ],
    },
    th: {
      about: 'โทเคนส่วนตัวสำหรับสคริปต์และ CI โทเคนทำงานในนามคุณ ด้วยบทบาทโปรเจกต์ของคุณ',
      steps: [
        'สร้างโทเคนและเลือกอายุการใช้งาน',
        'คัดลอกทันที เพราะแสดงให้เห็นครั้งเดียวเท่านั้น',
        'เพิกถอนโทเคนที่ไม่ใช้แล้ว',
      ],
    },
  },
  'api-docs': {
    en: {
      about: 'The REST API: every endpoint, its parameters and the answers it gives.',
      steps: [
        'Create an API token first.',
        'Send it as a bearer token with each request.',
        'Use the examples here as a starting point for scripts.',
      ],
    },
    th: {
      about: 'REST API ได้แก่ ทุก endpoint พารามิเตอร์ และผลลัพธ์ที่ได้',
      steps: [
        'สร้างโทเคน API ก่อน',
        'ส่งโทเคนแบบ bearer ไปกับทุกคำขอ',
        'ใช้ตัวอย่างในหน้านี้เป็นจุดเริ่มต้นของสคริปต์',
      ],
    },
  },
  users: {
    en: {
      about: 'Local accounts. Project roles are given on each project’s Members page.',
      steps: [
        'Create an account, or a technician account for the lab.',
        'Mark who is in the server team, in New user or Edit details. These people edit the server features of the AC models; everything else in Products they only read.',
        'Reset a password or turn an account off.',
        'Make someone an administrator only when they must manage every project.',
      ],
      note: 'Only system administrators can open this page.',
    },
    th: {
      about: 'บัญชีในระบบ บทบาทในแต่ละโปรเจกต์กำหนดที่หน้าสมาชิกของโปรเจกต์นั้น',
      steps: [
        'สร้างบัญชีผู้ใช้ หรือบัญชีช่างสำหรับแล็บ',
        'ระบุว่าใครอยู่ทีม Server ในหน้าต่างผู้ใช้ใหม่หรือแก้ไขข้อมูล คนในทีมแก้ฟีเจอร์ฝั่งเซิร์ฟเวอร์ของรุ่นแอร์ได้ ส่วนอื่นในเมนูผลิตภัณฑ์ดูได้อย่างเดียว',
        'รีเซ็ตรหัสผ่านหรือปิดบัญชี',
        'ตั้งใครเป็นผู้ดูแลระบบเมื่อเขาต้องดูแลทุกโปรเจกต์เท่านั้น',
      ],
      note: 'เฉพาะผู้ดูแลระบบเท่านั้นที่เปิดหน้านี้ได้',
    },
  },
};
