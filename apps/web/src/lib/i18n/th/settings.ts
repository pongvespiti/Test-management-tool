/** Thai wording of the Settings pages (colours, device library, project, Jira, report templates). */
export const TH_SETTINGS: Readonly<Record<string, string>> = {
  // What each project role may do (Members)
  'Read everything in the project and export test cases and reports.':
    'อ่านได้ทุกอย่างในโปรเจกต์ และส่งออกเทสต์เคสกับรายงานได้',
  'Reads everything like a viewer, and also sees the Team page and assigns test topics to people and sets due dates, and creates, edits and deletes releases and their builds. Does not record results or edit test cases.':
    'อ่านได้ทุกอย่างเหมือน Viewer และเปิดหน้าทีม มอบหมายหัวข้อทดสอบ กำหนดวันส่ง รวมถึงสร้าง แก้ไข และลบรุ่นที่ปล่อยกับ Build ได้ แต่บันทึกผลหรือแก้เทสต์เคสไม่ได้',
  'Also write test cases and shared steps, import from Excel or JUnit, create plans and runs, add, edit and delete the builds of a release, record results, report defects, use Jira and comment.':
    'เขียนเทสต์เคสและขั้นตอนที่ใช้ร่วมกัน นำเข้าจาก Excel หรือ JUnit สร้างแผนและรอบทดสอบ เพิ่ม แก้ไข และลบ Build ของรุ่นที่ปล่อย บันทึกผล แจ้ง defect ใช้ Jira และแสดงความคิดเห็นได้',
  'Also the team view and topic assignment of a manager, and manage suites and fields, releases and builds, members, report templates, integrations and project settings, approve reviews, delete items and reopen completed plans.':
    'เปิดหน้าทีมและมอบหมายหัวข้อได้เหมือนผู้จัดการ และจัดการชุดทดสอบกับฟิลด์ รุ่นที่ปล่อยกับ Build สมาชิก แม่แบบรายงาน การเชื่อมต่อ และการตั้งค่าโปรเจกต์ อนุมัติรีวิว ลบรายการ และเปิดแผนที่เสร็จแล้วอีกครั้งได้',
  'Release quality gate': 'เกณฑ์ปล่อยเวอร์ชัน',
  'Reports › Release summary shows READY to release when the release meets all four criteria.':
    'รายงาน › สรุป release จะแสดง พร้อมปล่อย เมื่อ release ผ่านครบทั้ง 4 เกณฑ์',
  'Most open Critical defects': 'defect วิกฤตที่ยังเปิดได้มากสุด',
  'Most open Major defects': 'defect ร้ายแรงที่ยังเปิดได้มากสุด',
  'Least cases executed (%)': 'เคสที่ทดสอบแล้วอย่างน้อย (%)',
  'Least pass rate (%)': 'อัตราผ่านอย่างน้อย (%)',
  'Use whole numbers: defects from 0 to {max}, percentages from 0 to 100.':
    'ใช้จำนวนเต็ม: defect ตั้งแต่ 0 ถึง {max} เปอร์เซ็นต์ตั้งแต่ 0 ถึง 100',
  'Save quality gate': 'บันทึกเกณฑ์',
  // Device colours
  'Copy failed — select and copy manually': 'คัดลอกไม่สำเร็จ — เลือกข้อความแล้วคัดลอกเอง',
  'Colour preview': 'ตัวอย่างสี',
  Group: 'กลุ่ม',
  'Device under test colours': 'สีของอุปกรณ์ที่ทดสอบ',
  'Striped rows': 'แถวสลับสี',
  'Stripe colour': 'สีแถวสลับ',
  'Reset to default': 'คืนค่าเริ่มต้น',
  'Save colours': 'บันทึกสี',
  // Device library tree
  'The type becomes the item name in a run environment and a column of the Device under test table.':
    'ชนิดจะกลายเป็นชื่อรายการในสภาพแวดล้อมของรอบทดสอบ และเป็นคอลัมน์ในตารางอุปกรณ์ที่ทดสอบ',
  'Move {value} under…': 'ย้าย {value} ไปไว้ใต้…',
  'Its own items move with it.': 'รายการย่อยของมันจะย้ายตามไปด้วย',
  'Note for {value}': 'บันทึกของ {value}',
  'Shown beside the item here, for example where the unit is kept or what it is for.':
    'แสดงข้างรายการนี้ เช่น เก็บยูนิตไว้ที่ไหนหรือใช้ทำอะไร',
  'Save note': 'บันทึกโน้ต',
  'Counting runs…': 'กำลังนับรอบทดสอบ…',
  'The new name is also written into existing runs (not those of completed test plans), suite environment templates and saved summary views.':
    'ชื่อใหม่จะถูกเขียนลงในรอบทดสอบที่มีอยู่ด้วย (ไม่รวมแผนการทดสอบที่เสร็จแล้ว) แม่แบบสภาพแวดล้อมของชุดทดสอบ และมุมมองสรุปที่บันทึกไว้',
  'New name': 'ชื่อใหม่',
  Rename: 'เปลี่ยนชื่อ',
  'Units, adapters, phones and their versions as a tree — put any item under any item. Runs pick their environment from here; lab devices take their model from here.':
    'ยูนิต อะแดปเตอร์ โทรศัพท์ และเวอร์ชันของมันเป็นต้นไม้ — วางรายการใดไว้ใต้รายการใดก็ได้ รอบทดสอบเลือกสภาพแวดล้อมจากที่นี่ อุปกรณ์ในแล็บเลือกรุ่นจากที่นี่',
  'Tidy existing runs': 'จัดระเบียบรอบทดสอบที่มีอยู่',
  'No items yet': 'ยังไม่มีรายการ',
  'Add a top-level item such as Type RA, Platform Android or Adapter type Gen 2, then add items under it.':
    'เพิ่มรายการระดับบน เช่น Type RA, Platform Android หรือ Adapter type Gen 2 แล้วเพิ่มรายการย่อยไว้ใต้มัน',
  'Delete or move its items first': 'ลบหรือย้ายรายการย่อยของมันก่อน',
  Retired: 'เลิกใช้แล้ว',
  'Offer it again in Pick from library and suggestions':
    'ให้เลือกและแนะนำอีกครั้งใน Pick from library และคำแนะนำ',
  'Hide it and the items under it from Pick from library and suggestions. Runs that already use it stay valid.':
    'ซ่อนค่านี้และรายการใต้มันจาก Pick from library และคำแนะนำ รอบทดสอบที่ใช้ค่านี้อยู่แล้วยังถูกต้อง',
  Types: 'ชนิด',
  'Device under test tables': 'ตารางอุปกรณ์ที่ทดสอบ',
  'Default view': 'มุมมองเริ่มต้น',
  'Save view settings': 'บันทึกการตั้งค่ามุมมอง',
  // Project settings
  'Suggests the Doc. No. of new test plans. Leave empty for the default {DEFAULT_DOC_NO_PATTERN}.':
    'ใช้เสนอเลขที่เอกสารของแผนการทดสอบใหม่ เว้นว่างเพื่อใช้ค่าเริ่มต้น {DEFAULT_DOC_NO_PATTERN}',
  'Insert a token': 'แทรกโทเค็น',
  'Insert:': 'แทรก:',
  'Next suggested number': 'เลขที่ที่แนะนำถัดไป',
  'Without {SEQ} every plan of a month gets the same suggestion.':
    'ถ้าไม่มี {SEQ} ทุกแผนในเดือนเดียวกันจะได้เลขที่ที่แนะนำเหมือนกัน',
  'This project is archived. It stays readable; restore it to show it among the active projects again.':
    'โปรเจกต์นี้ถูกเก็บถาวรแล้ว ยังอ่านได้ กู้คืนเพื่อให้แสดงในโปรเจกต์ที่ใช้งานอีกครั้ง',
  'Restore project': 'กู้คืนโปรเจกต์',
  'Only project leads can change these settings.':
    'เฉพาะหัวหน้าโปรเจกต์เท่านั้นที่เปลี่ยนการตั้งค่านี้ได้',
  'Cannot be changed': 'เปลี่ยนไม่ได้',
  'Shown in the header and on exported reports': 'แสดงในส่วนหัวและในรายงานที่ส่งออก',
  'Document numbers': 'เลขที่เอกสาร',
  'Test case review': 'การรีวิวเทสต์เคส',
  'Require review before cases are Ready': 'ต้องรีวิวก่อนที่เคสจะเป็น Ready',
  'On — only leads make cases Ready.': 'เปิด — เฉพาะหัวหน้าทีมเท่านั้นที่ทำให้เคสเป็น Ready',
  'Off — testers can mark cases Ready themselves.':
    'ปิด — Tester ทำเครื่องหมายเคสเป็น Ready ได้เอง',
  'When review is required': 'เมื่อต้องรีวิว',
  'Save settings': 'บันทึกการตั้งค่า',
  'Archive project': 'เก็บโปรเจกต์ถาวร',
  'For finished product lines. Nothing is deleted and members can still read everything; the project is greyed out on the Projects page. You can restore it at any time.':
    'สำหรับสายผลิตภัณฑ์ที่เสร็จแล้ว ไม่มีอะไรถูกลบและสมาชิกยังอ่านได้ทั้งหมด โปรเจกต์จะเป็นสีเทาในหน้าโปรเจกต์ กู้คืนได้ทุกเมื่อ',
  // Jira
  'Not set up': 'ยังไม่ได้ตั้งค่า',
  Enabled: 'เปิดใช้งาน',
  'Turned off': 'ปิดอยู่',
  'Create Jira issues from defects, link existing issues and show their Jira status.':
    'สร้างรายการ Jira จาก defect เชื่อมรายการที่มีอยู่ และแสดงสถานะใน Jira',
  'Jira is not connected to this project. A project lead can set it up on this page.':
    'Jira ยังไม่ได้เชื่อมกับโปรเจกต์นี้ หัวหน้าโปรเจกต์ตั้งค่าได้ในหน้านี้',
  'Jira site': 'ไซต์ Jira',
  'On a defect, use “Create Jira issue” or “Link Jira issue”; “Sync” refreshes the Jira status.':
    'ที่ defect ใช้ “Create Jira issue” หรือ “Link Jira issue” ส่วน “Sync” จะอัปเดตสถานะจาก Jira',
  'The connection is turned off: Jira actions on defects are not available.':
    'การเชื่อมต่อถูกปิดอยู่: ใช้การดำเนินการ Jira ที่ defect ไม่ได้',
  'Creating a token': 'การสร้างโทเค็น',
  'Jira Server / Data Center — personal access token':
    'Jira Server / Data Center — personal access token',
  'In Jira, open your profile picture → Profile.': 'ใน Jira เปิดรูปโปรไฟล์ของคุณ → Profile',
  'Choose Personal Access Tokens → Create token.': 'เลือก Personal Access Tokens → Create token',
  'Name it (e.g. “TMT”), set an expiry if your policy needs one, and copy it.':
    'ตั้งชื่อ (เช่น “TMT”) กำหนดวันหมดอายุหากนโยบายของคุณต้องการ แล้วคัดลอกไว้',
  'Jira Cloud — e-mail + API token': 'Jira Cloud — อีเมล + API token',
  'Create API token, name it “TMT” and copy it.':
    'เลือก Create API token ตั้งชื่อ “TMT” แล้วคัดลอกไว้',
  'Use “E-mail + API token” with your Atlassian account e-mail.':
    'ใช้ “E-mail + API token” กับอีเมลบัญชี Atlassian ของคุณ',
  'The token is encrypted on the TMT server (AES-256-GCM) and never sent back to the browser.':
    'โทเค็นถูกเข้ารหัสบนเซิร์ฟเวอร์ TMT (AES-256-GCM) และไม่ส่งกลับมาที่เบราว์เซอร์',
  'Could not load the Jira settings': 'โหลดการตั้งค่า Jira ไม่ได้',
  'Could not load the Jira status': 'โหลดสถานะ Jira ไม่ได้',
  'Testers can create Jira issues from defects, link existing issues and sync their status.':
    'Tester สร้างรายการ Jira จาก defect เชื่อมรายการที่มีอยู่ และซิงก์สถานะได้',
  'Jira URL': 'URL ของ Jira',
  'Address of your Jira site, without /browse/… or /rest/…':
    'ที่อยู่ของไซต์ Jira โดยไม่ต้องมี /browse/… หรือ /rest/…',
  'Project key': 'คีย์โปรเจกต์',
  'Jira project for new issues': 'โปรเจกต์ Jira สำหรับรายการใหม่',
  'Issue type': 'ชนิดรายการ',
  'Type of the created issues': 'ชนิดของรายการที่สร้าง',
  'Atlassian account e-mail': 'อีเมลบัญชี Atlassian',
  'The account the API token belongs to': 'บัญชีที่เป็นเจ้าของ API token',
  'API token': 'API token',
  'Personal access token': 'Personal access token',
  'Leave blank to keep the stored token; type a new one to replace it.':
    'เว้นว่างเพื่อคงโทเค็นที่เก็บไว้ พิมพ์ใหม่เพื่อแทนที่',
  'The stored token is only sent to the Jira server it was saved for — enter it for this URL.':
    'โทเค็นที่เก็บไว้ส่งไปยังเซิร์ฟเวอร์ Jira ที่บันทึกไว้เท่านั้น — กรอกใหม่สำหรับ URL นี้',
  'Stored encrypted on the TMT server and never shown again.':
    'เก็บแบบเข้ารหัสบนเซิร์ฟเวอร์ TMT และไม่แสดงอีก',
  "Verify the server's TLS certificate": 'ตรวจสอบใบรับรอง TLS ของเซิร์ฟเวอร์',
  'Keep this on. Turn it off only for a Jira server whose certificate the TMT server does not trust.':
    'เปิดไว้ ปิดเฉพาะกับเซิร์ฟเวอร์ Jira ที่เซิร์ฟเวอร์ TMT ไม่เชื่อถือใบรับรอง',
  'Not saved yet': 'ยังไม่ได้บันทึก',
  // Report templates
  'Placeholder reference': 'รายการตัวแทนค่า (placeholder)',
  'None for this project.': 'ไม่มีสำหรับโปรเจกต์นี้',
  'Could not check the template': 'ตรวจแม่แบบไม่ได้',
  Placeholders: 'ตัวแทนค่า (placeholder)',
  'Run sheet': 'ชีตของรอบทดสอบ',
  Sheets: 'ชีต',
  'Ready to use': 'พร้อมใช้งาน',
  'The run sheet is copied once per test run, renamed to the run code, and the original is removed.':
    'ชีตของรอบทดสอบถูกคัดลอกหนึ่งชีตต่อหนึ่งรอบทดสอบ เปลี่ยนชื่อเป็นรหัสรอบทดสอบ แล้วลบชีตต้นฉบับ',
  'Unknown placeholders': 'placeholder ที่ไม่รู้จัก',
  'Did you mean': 'คุณหมายถึง',
  'Environment, custom-field and summary-group placeholders are accepted by their shape because their values depend on the exported plan.':
    'placeholder ของสภาพแวดล้อม ฟิลด์กำหนดเอง และกลุ่มสรุปรับตามรูปแบบ เพราะค่าขึ้นกับแผนที่ส่งออก',
  'Test report (controlled form)': 'รายงานการทดสอบ (แบบฟอร์มควบคุม)',
  'Shown when choosing a template for an export': 'แสดงตอนเลือกแม่แบบเพื่อส่งออก',
  'All suites': 'ทุกชุดทดสอบ',
  'Optional — for a form made for one suite':
    'ไม่บังคับ — สำหรับแบบฟอร์มที่ทำไว้สำหรับชุดทดสอบเดียว',
  'Which document / revision of the controlled form this is':
    'นี่คือเอกสารหรือฉบับแก้ไขใดของแบบฟอร์มควบคุม',
  'Choose or type a sheet name': 'เลือกหรือพิมพ์ชื่อชีต',
  'Copied once per test run and renamed to the run code. Leave empty when the form has no per-run sheet.':
    'คัดลอกหนึ่งชีตต่อหนึ่งรอบทดสอบและเปลี่ยนชื่อเป็นรหัสรอบทดสอบ เว้นว่างเมื่อแบบฟอร์มไม่มีชีตต่อรอบทดสอบ',
  'Drop the blank form here, or click to choose it':
    'ลากแบบฟอร์มเปล่ามาวางที่นี่ หรือคลิกเพื่อเลือก',
  'Excel workbook (.xlsx) with ${…} placeholders': 'ไฟล์ Excel (.xlsx) ที่มี placeholder ${…}',
  'Use as the default template for exports': 'ใช้เป็นแม่แบบเริ่มต้นสำหรับการส่งออก',
  'Used for every plan that has no template chosen.': 'ใช้กับทุกแผนที่ยังไม่ได้เลือกแม่แบบ',
  'Save template': 'บันทึกแม่แบบ',
  'How templates work': 'แม่แบบทำงานอย่างไร',
  'Upload template': 'อัปโหลดแม่แบบ',
  Template: 'แม่แบบ',
  Added: 'เพิ่มเมื่อ',
  'Upload report template': 'อัปโหลดแม่แบบรายงาน',
  'The blank controlled form with placeholders, and how exports use it.':
    'แบบฟอร์มควบคุมเปล่าที่มี placeholder และวิธีที่การส่งออกใช้มัน',
  'Edit template': 'แก้ไขแม่แบบ',
  'Name, suite, description and run sheet of the template.':
    'ชื่อ ชุดทดสอบ คำอธิบาย และชีตของรอบทดสอบของแม่แบบ',
  'Check · {name}': 'ตรวจ · {name}',
  'Placeholders and sheets found in the template workbook.': 'placeholder และชีตที่พบในไฟล์แม่แบบ',
  // Type details / rename values
  '{label} · group and header colour': '{label} · กลุ่มและสีหัวคอลัมน์',
  'The group name is shown above the columns of this branch in view C and Excel C (for example UNIT or MOBILE). Leave it empty to show the type name.':
    'ชื่อกลุ่มแสดงเหนือคอลัมน์ของสายนี้ในมุมมอง C และ Excel C (เช่น UNIT หรือ MOBILE) เว้นว่างเพื่อแสดงชื่อชนิด',
  'Group name': 'ชื่อกลุ่ม',
  'Column header colour': 'สีหัวคอลัมน์',
  'Each as an item of its own type.': 'แต่ละรายการเป็นรายการของชนิดของตัวเอง',
  'Change “{value}” in runs to…': 'เปลี่ยน “{value}” ในรอบทดสอบเป็น…',
  'For runs typed with a different spelling. The runs keep everything else.':
    'สำหรับรอบทดสอบที่พิมพ์ด้วยการสะกดต่างออกไป ส่วนอื่นของรอบทดสอบคงเดิม',
  'Typed in runs but not listed above. Runs keep them as typed.':
    'พิมพ์ไว้ในรอบทดสอบแต่ไม่อยู่ในรายการข้างบน รอบทดสอบคงไว้ตามที่พิมพ์',
  'Add {size} selected…': 'เพิ่มที่เลือก {size} รายการ…',
  'Add…': 'เพิ่ม…',
  'Same as…': 'เหมือนกับ…',
  'Add item': 'เพิ่มรายการ',
  // Fixing teams (R4c)
  team: 'ทีม',
  'Team name': 'ชื่อทีม',
  'Team lead': 'หัวหน้าทีม',
  'Add team': 'เพิ่มทีม',
  'Edit team': 'แก้ไขทีม',
  'No lead yet': 'ยังไม่มีหัวหน้าทีม',
  'No fixing teams yet': 'ยังไม่มีทีมที่แก้',
  'Add a team such as App or Firmware and choose its people. A tester then assigns a defect to the team or to one of its people.':
    'เพิ่มทีม เช่น App หรือ Firmware แล้วเลือกคนในทีม จากนั้น Tester มอบหมาย defect ให้ทีมหรือให้คนในทีมได้',
  'No members yet': 'ยังไม่มีสมาชิก',
  'Choose the people of this team': 'เลือกคนในทีมนี้',
  'Members are listed first when a defect is assigned to this team.':
    'สมาชิกจะอยู่ต้นรายการเมื่อมอบหมาย defect ให้ทีมนี้',
  'Its defects stay as they are, without a team.': 'defect ของทีมนี้ยังอยู่ แต่จะไม่มีทีม',
  'teams that fix defects, each with a lead and its members':
    'ทีมที่แก้ defect แต่ละทีมมีหัวหน้าและสมาชิก',
  'read only — leads can change the teams': 'อ่านอย่างเดียว — หัวหน้าโปรเจกต์แก้ทีมได้',
  'Team “{name}” saved.': 'บันทึกทีม “{name}” แล้ว',
  'Team “{name}” removed.': 'ลบทีม “{name}” แล้ว',
  'A team with this name already exists': 'มีทีมชื่อนี้อยู่แล้ว',
  'e.g. App, Firmware, Cloud': 'เช่น App, Firmware, Cloud',
  'Defects sent to this team are assigned to the lead, who can hand them on.':
    'defect ที่ส่งให้ทีมนี้จะมอบหมายให้หัวหน้าทีม ซึ่งส่งต่อให้คนอื่นได้',
  'Could not save the team': 'บันทึกทีมไม่สำเร็จ',
  'Could not remove the team': 'ลบทีมไม่สำเร็จ',
  'Reads everything like a viewer, and also works the defects: reports, edits, assigns and moves them, and comments on them. Does not record results, edit test cases or edit plans.':
    'ดูได้ทุกอย่างเหมือนผู้ดู และทำงานกับ defect: แจ้ง แก้ มอบหมาย เปลี่ยนสถานะ และคอมเมนต์ ไม่บันทึกผลทดสอบ ไม่แก้เทสต์เคสหรือแผน',
  // Defects card (stuck defects, queue item 6)
  'When an open defect shows in the “Stuck” view of the Defects page.':
    'กำหนดว่า defect ที่เปิดอยู่จะขึ้นในมุมมอง “ค้าง” ของหน้าข้อบกพร่องเมื่อใด',
  'Stuck after (days)': 'ถือว่าค้างเมื่อเกิน (วัน)',
  'Counted from the day the defect was reported; Closed and Rejected never count. {min}–{max} days.':
    'นับจากวันที่แจ้ง defect ไม่นับที่ปิดแล้วหรือปฏิเสธแล้ว ตั้งได้ {min}–{max} วัน',
};
