/** Thai wording of the pieces of sentences that sit next to links, code and numbers. */
export const TH_FRAGMENTS: Readonly<Record<string, string>> = {
  'in all suites — press Enter to filter the library.': 'ในทุกชุดทดสอบ — กด Enter เพื่อกรองคลัง',
  Send: 'ส่ง',
  '. Create a token on the': '. สร้างโทเค็นในหน้า',
  'page. Token requests need no CSRF header and act with your project roles. Tokens cannot manage tokens, passwords or users (':
    'อีกครั้ง คำขอที่ใช้โทเค็นไม่ต้องมี CSRF header และทำงานด้วยบทบาทในโปรเจกต์ของคุณ โทเค็นจัดการโทเค็น รหัสผ่าน หรือผู้ใช้ไม่ได้ (',
  '); endpoints marked “Session only” refuse them.':
    '); endpoint ที่ระบุ “Session only” จะปฏิเสธโทเค็น',
  'sets the': 'ตั้งค่า',
  'cookie. With the cookie, POST, PUT, PATCH and DELETE requests must also send':
    'cookie เมื่อใช้ cookie คำขอ POST, PUT, PATCH และ DELETE ต้องส่งเพิ่มด้วย',
  '(CSRF protection). Not needed with a token.': '(ป้องกัน CSRF) ไม่ต้องใช้เมื่อใช้โทเค็น',
  'JSON bodies; times are ISO-8601, calendar dates':
    'เนื้อหาเป็น JSON เวลาเป็น ISO-8601 วันที่ปฏิทินเป็น',
  '. Project roles are viewer < tester < lead (administrators act as lead); non-members get 404.':
    '. บทบาทในโปรเจกต์: viewer < tester < lead (ผู้ดูแลระบบทำหน้าที่เป็น lead) คนที่ไม่ใช่สมาชิกจะได้ 404',
  Revoke: 'เพิกถอน',
  of: 'จาก',
  'active tokens. Last use is updated at most every 5 minutes.':
    'โทเค็นที่ใช้งานอยู่ เวลาใช้ล่าสุดอัปเดตอย่างน้อยทุก 5 นาที',
  'The ids are in the address of the run page:': 'id อยู่ในที่อยู่ของหน้ารอบทดสอบ:',
  '/projects/<projectId>/runs/<runId>': '/projects/<projectId>/runs/<runId>',
  '. Add': '. เพิ่ม',
  'to preview without saving.': 'เพื่อดูตัวอย่างโดยไม่บันทึก',
  'This is the only time it is shown. Store it like a password, e.g. as a secret variable':
    'จะแสดงเพียงครั้งเดียว เก็บไว้เหมือนรหัสผ่าน เช่น เป็นตัวแปรลับ',
  'in your CI system. It acts with your project roles.':
    'ในระบบ CI ของคุณ โทเค็นทำงานด้วยบทบาทในโปรเจกต์ของคุณ',
  '· listed as': '· แสดงเป็น',
  'used by this case': 'ที่เคสนี้ใช้',
  'deleted and add no steps. Edit the case to remove':
    'ถูกลบและไม่เพิ่มขั้นตอน แก้ไขเคสเพื่อเอาออก',
  'Imported from': 'นำเข้าจาก',
  '· updated': '· อัปเดต',
  '· version': '· เวอร์ชัน',
  "Groups cases in the report's summary table": 'จัดกลุ่มเคสในตารางสรุปของรายงาน',
  Version: 'เวอร์ชัน',
  'Changed:': 'เปลี่ยน:',
  "Optional — added to the case's comments": 'ไม่บังคับ — เพิ่มลงในความคิดเห็นของเคส',
  'No shared steps match “': 'ไม่มีขั้นตอนที่ใช้ร่วมกันที่ตรงกับ “',
  '· used by': '· ใช้โดย',
  'No steps yet. Add the first step': 'ยังไม่มีขั้นตอน เพิ่มขั้นตอนแรก',
  'Shared ·': 'ใช้ร่วมกัน ·',
  'Edited on the': 'แก้ไขในหน้า',
  '— changes apply to every case that uses them.': '— การเปลี่ยนแปลงมีผลกับทุกเคสที่ใช้',
  'Drop files here or click to choose': 'ลากไฟล์มาวางที่นี่ หรือคลิกเพื่อเลือก',
  'changed — review the cases': 'เปลี่ยนแล้ว — ตรวจเคส',
  'Also in the way:': 'สิ่งที่ขวางอยู่อีก:',
  'failed in': 'ไม่ผ่านใน',
  'Reported by': 'แจ้งโดย',
  "Added to the defect's comments, e.g. the fix version or why it is rejected.":
    'เพิ่มลงในความคิดเห็นของ defect เช่น เวอร์ชันที่แก้ หรือเหตุผลที่ปฏิเสธ',
  'Sync status': 'ซิงก์สถานะ',
  'Create Jira issue': 'สร้างรายการ Jira',
  'Link existing': 'เชื่อมรายการที่มีอยู่',
  '· since': '· ตั้งแต่',
  since: 'ตั้งแต่',
  imported: 'นำเข้าแล้ว',
  'Sample (row': 'ตัวอย่าง (แถว',
  'below row': 'ใต้แถว',
  '. Rows whose only content is a section name open a section; rows without a title or code are added to the case above. The preview shows exactly what will happen.':
    '. แถวที่มีเฉพาะชื่อหมวดจะเปิดหมวดใหม่ แถวที่ไม่มีชื่อหรือรหัสจะถูกเพิ่มเข้าเคสข้างบน ตัวอย่างแสดงสิ่งที่จะเกิดขึ้นจริง',
  'above the table': 'เหนือตาราง',
  '. The labels can become the suite’s environment template (next step).':
    '. ป้ายเหล่านี้เป็นแม่แบบสภาพแวดล้อมของชุดทดสอบได้ (ขั้นตอนถัดไป)',
  'Preview · first': 'ตัวอย่าง · แรก',
  'Into “': 'เข้าสู่ “',
  'Layout recognised:': 'รู้จักรูปแบบ:',
  '— check the column mapping in the next step.': '— ตรวจการจับคู่คอลัมน์ในขั้นตอนถัดไป',
  'Header on row': 'หัวตารางอยู่แถว',
  'mapped automatically)': 'จับคู่อัตโนมัติ)',
  Uploading: 'กำลังอัปโหลด',
  Step: 'ขั้นตอน',
  'Add member': 'เพิ่มสมาชิก',
  'NG ·': 'NG ·',
  'blocked ·': 'ถูกบล็อก ·',
  untested: 'ยังไม่ทดสอบ',
  'Use “': 'ใช้ “',
  '” (typed)': '” (ที่พิมพ์)',
  'Show all (+': 'แสดงทั้งหมด (+',
  more: 'เพิ่มเติม',
  'Built-in = a ready test plan layout. Or pick your own test plan form that uses':
    'Built-in = รูปแบบแผนการทดสอบสำเร็จรูป หรือเลือกแบบฟอร์มแผนการทดสอบของคุณที่ใช้',
  'Project default': 'ค่าเริ่มต้นของโปรเจกต์',
  "This plan's template": 'แม่แบบของแผนนี้',
  'Download .xlsx': 'ดาวน์โหลด .xlsx',
  'in the suite. Leave a filter empty to include everything; filters are combined.':
    'ในชุดทดสอบ เว้นตัวกรองว่างเพื่อรวมทั้งหมด ตัวกรองหลายตัวใช้ร่วมกัน',
  for: 'สำหรับ',
  'This adds': 'การเพิ่มนี้จะเพิ่ม',
  'rows but only': 'แถว แต่ใส่ได้เพียง',
  'more fit. Tick fewer items.': 'แถวเพิ่มเติม ให้ติ๊กน้อยลง',
  'still untested.': 'ยังไม่ทดสอบ',
  'No overall judgement is set.': 'ยังไม่ได้ตั้งผลตัดสินรวม',
  'No overall judgement is set (suggested: {judgement}).':
    'ยังไม่ได้ตั้งผลตัดสินรวม (แนะนำ: {judgement})',
  'Results, runs and plan details become read-only until you reopen the plan. Then export the report, sign it and attach the scan.':
    'ผล รอบทดสอบ และรายละเอียดแผนจะเป็นแบบอ่านอย่างเดียวจนกว่าคุณจะเปิดแผนอีกครั้ง จากนั้นส่งออกรายงาน เซ็น และแนบไฟล์สแกน',
  'Results, runs and plan details become read-only — only a lead can reopen it. Then export the report, sign it and attach the scan.':
    'ผล รอบทดสอบ และรายละเอียดแผนจะเป็นแบบอ่านอย่างเดียว เปิดแผนอีกครั้งได้เฉพาะหัวหน้าทีม จากนั้นส่งออกรายงาน เซ็น และแนบไฟล์สแกน',
  Its: 'ของมัน',
  'are deleted too.': 'จะถูกลบด้วย',
  'Complete & lock results': 'เสร็จสิ้นและล็อกผล',
  Completed: 'เสร็จสิ้นแล้ว',
  'Runs, results and plan details can no longer be changed':
    'เปลี่ยนรอบทดสอบ ผล และรายละเอียดแผนไม่ได้อีกแล้ว',
  across: 'ใน',
  'are deleted with it.': 'จะถูกลบไปพร้อมกัน',
  'Re-run of': 'ทดสอบซ้ำของ',
  Due: 'กำหนดส่ง',
  'Suggested:': 'แนะนำ:',
  "Click “Page break” between two rows below to start a new page there. In the browser's print dialog, switch off “Headers and footers” so the browser does not add its own date and address.":
    'คลิก “ขึ้นหน้าใหม่” ระหว่างสองแถวด้านล่างเพื่อขึ้นหน้าใหม่ตรงนั้น ในหน้าต่างพิมพ์ของเบราว์เซอร์ ให้ปิด “Headers and footers” เพื่อไม่ให้เบราว์เซอร์เติมวันที่และที่อยู่เอง',
  Fixed: 'แก้แล้ว',
  'Changed after signing on': 'เปลี่ยนหลังเซ็นเมื่อ',
  '. All signatures were cleared.': '. ล้างลายเซ็นทั้งหมดแล้ว',
  'Creates a run with the same': 'สร้างรอบทดสอบที่มี',
  as: 'เหมือนกับ',
  'and fresh (untested) results. Update the environment for the new configuration.':
    'และผลใหม่ (ยังไม่ทดสอบ) อัปเดตสภาพแวดล้อมให้ตรงกับการกำหนดค่าใหม่',
  'Creates a new run in this plan with the cases of': 'สร้างรอบทดสอบใหม่ในแผนนี้ด้วยเคสของ',
  'whose current result is one of the chosen ones — typically NG and Blocked after a fix.':
    'ที่ผลปัจจุบันเป็นหนึ่งในที่เลือก — ปกติคือ NG และ Blocked หลังแก้',
  'No sub-topics — add one with +.': 'ไม่มีหัวข้อย่อย — เพิ่มด้วย +',
  'Topics, sub-topics, texts, pictures, links and grey rows are copied; Result starts empty.':
    'หัวข้อ หัวข้อย่อย ข้อความ รูป ลิงก์ และแถวสีเทาจะถูกคัดลอก ส่วนผลเริ่มต้นว่าง',
  'Test plan for': 'แผนการทดสอบสำหรับ',
  'For a PDF, choose “Save as PDF” as the printer.':
    'หากต้องการ PDF ให้เลือก “Save as PDF” เป็นเครื่องพิมพ์',
  'Preview at the printable width of': 'ตัวอย่างที่ความกว้างสำหรับพิมพ์ของ',
  'Page break': 'ขึ้นหน้าใหม่',
  'Export Excel': 'ส่งออก Excel',
  'Copied from': 'คัดลอกจาก',
  'cases in at least one run': 'เคสที่อยู่ในรอบทดสอบอย่างน้อยหนึ่งรอบ',
  'of the cases in scope have a result': 'ของเคสในขอบเขตมีผลแล้ว',
  defects: 'defect',
  'Out of': 'จาก',
  cases: 'เคส',
  'passed ·': 'ผ่าน ·',
  'failed ·': 'ไม่ผ่าน ·',
  'not run': 'ไม่ได้ทดสอบ',
  'At the end of': 'เมื่อสิ้นสุด',
  executed: 'ทดสอบแล้ว',
  'Choose a column for': 'เลือกคอลัมน์สำหรับ',
  'new ·': 'ใหม่ ·',
  'updated ·': 'อัปเดต ·',
  'skipped ·': 'ข้าม ·',
  invalid: 'ไม่ถูกต้อง',
  'Not an issue key:': 'ไม่ใช่คีย์ของรายการ:',
  'The text changed': 'ข้อความเปลี่ยน',
  'Tests in file': 'เทสต์ในไฟล์',
  Matched: 'จับคู่ได้',
  Unmatched: 'จับคู่ไม่ได้',
  'Run cases updated': 'เคสในรอบทดสอบที่อัปเดต',
  'Cases created': 'เคสที่สร้าง',
  'Results:': 'ผล:',
  '… and': '… และอีก',
  'Tests without a run case (': 'เทสต์ที่ไม่มีเคสในรอบทดสอบ (',
  updated: 'อัปเดตแล้ว',
  '. The results are recorded with the source “JUnit import”.':
    '. ผลจะถูกบันทึกโดยระบุที่มาเป็น “JUnit import”',
  'No run case would change. Check the matching rule':
    'ไม่มีเคสในรอบทดสอบที่จะเปลี่ยน ตรวจกฎการจับคู่',
  Elapsed: 'เวลาที่ใช้',
  'Save & next': 'บันทึกและถัดไป',
  'Evidence (': 'หลักฐาน (',
  'Linked defects (': 'defect ที่เชื่อม (',
  'Other runs': 'รอบทดสอบอื่น',
  'is completed, so results of this run cannot be changed. A lead can reopen the plan.':
    'เสร็จสิ้นแล้ว จึงเปลี่ยนผลของรอบทดสอบนี้ไม่ได้ หัวหน้าทีมเปิดแผนซ้ำได้',
  'Download Excel': 'ดาวน์โหลด Excel',
  Generated: 'สร้างเมื่อ',
  by: 'โดย',
  ') · Pass rate': ') · อัตราผ่าน',
  'Not started.': 'ยังไม่เริ่ม',
  'Report a new defect on the': 'แจ้ง defect ใหม่ที่หน้า',
  ', then link it here.': ' แล้วเชื่อมที่นี่',
  'Used by views A and C, by the "as on screen" print styles and by Excel styles A and C. The formal style stays black and white. Colours of single types and values are set in the Device library.':
    'ใช้กับมุมมอง A และ C รูปแบบพิมพ์ "as on screen" และรูปแบบ Excel A และ C รูปแบบทางการยังเป็นขาวดำ สีของแต่ละชนิดและค่าตั้งในคลังอุปกรณ์',
  'is hard to read on its background': 'อ่านยากบนพื้นหลังของมัน',
  '. Try': '. ลอง',
  'text.': 'ข้อความ',
  'of completed test plans stay as signed; reopen the plan first to change them.':
    'ของแผนการทดสอบที่เสร็จแล้วคงตามที่เซ็น เปิดแผนซ้ำก่อนจึงจะเปลี่ยนได้',
  'The view everyone sees until they pick their own, and how much each view shows in the test plan before "Show all".':
    'มุมมองที่ทุกคนเห็นจนกว่าจะเลือกเอง และจำนวนที่แต่ละมุมมองแสดงในแผนการทดสอบก่อน "Show all"',
  'For a plan created in': 'สำหรับแผนที่สร้างใน',
  '. Testers can still type another number — the official one comes from document control.':
    '. Tester ยังพิมพ์เลขอื่นได้ — เลขทางการมาจากฝ่ายควบคุมเอกสาร',
  'as text.': 'เป็นข้อความ',
  "New test plans get a suggested document number from this pattern, e.g. the team's":
    'แผนการทดสอบใหม่จะได้เลขที่เอกสารที่แนะนำจากรูปแบบนี้ เช่น ของทีม',
  "Decide whether test cases need a lead's approval before they can be used as Ready.":
    'กำหนดว่าเทสต์เคสต้องให้หัวหน้าทีมอนุมัติก่อนจึงใช้เป็น Ready ได้หรือไม่',
  'Testers submit cases for review; leads approve them or request changes on the':
    'Tester ส่งเคสรีวิว หัวหน้าทีมอนุมัติหรือขอให้แก้ไขในหน้า',
  'page.': 'เหล่านี้',
  'Go to': 'ไปที่',
  '→ Security → Create and manage API tokens.': '→ Security → Create and manage API tokens',
  "Issues are created as the token's user, who needs the Browse projects and Create issues permissions in the Jira project. Use a service account if your team has one.":
    'รายการถูกสร้างในนามผู้ใช้ของโทเค็น ซึ่งต้องมีสิทธิ์ Browse projects และ Create issues ในโปรเจกต์ Jira ใช้บัญชีบริการหากทีมมี',
  "Certificate checks are off for this Jira server, so the connection could be intercepted. Prefer installing your company's CA certificate on the TMT server (":
    'ปิดการตรวจใบรับรองของเซิร์ฟเวอร์ Jira นี้อยู่ การเชื่อมต่ออาจถูกดักฟังได้ ควรติดตั้งใบรับรอง CA ของบริษัทบนเซิร์ฟเวอร์ TMT (',
  ') and keep verification on.': ') และเปิดการตรวจสอบไว้',
  'Test connection': 'ทดสอบการเชื่อมต่อ',
  "Click a placeholder to copy it, then paste it into a cell of the form. Custom fields, environment labels and summary groups come from this project's suites.":
    'คลิก placeholder เพื่อคัดลอก แล้ววางลงในเซลล์ของแบบฟอร์ม ฟิลด์กำหนดเอง ป้ายสภาพแวดล้อม และกลุ่มสรุปมาจากชุดทดสอบของโปรเจกต์นี้',
  '· drop or click to choose another file': '· ลากมาวางหรือคลิกเพื่อเลือกไฟล์อื่น',
  'Upload and check': 'อัปโหลดและตรวจ',
  "Exports fill the team's own Excel form, so the report matches the controlled document. Tip: download the built-in template to see a working example.":
    'การส่งออกจะกรอกลงในแบบฟอร์ม Excel ของทีม รายงานจึงตรงกับเอกสารควบคุม เคล็ดลับ: ดาวน์โหลดแม่แบบ built-in เพื่อดูตัวอย่างที่ใช้งานได้',
  'Plans that use it export with the default template instead':
    'แผนที่ใช้แม่แบบนี้จะส่งออกด้วยแม่แบบเริ่มต้นแทน',
  Default: 'ค่าเริ่มต้น',
  'Used for plans that have no template chosen': 'ใช้กับแผนที่ยังไม่ได้เลือกแม่แบบ',
  'Built-in': 'Built-in',
  'Ships with TMT': 'มาพร้อมกับ TMT',
  'Set as default': 'ตั้งเป็นค่าเริ่มต้น',
  "No uploaded templates yet. Upload the team's blank controlled form with placeholders so exported reports match the document exactly.":
    'ยังไม่มีแม่แบบที่อัปโหลด อัปโหลดแบบฟอร์มควบคุมเปล่าของทีมที่มี placeholder เพื่อให้รายงานที่ส่งออกตรงกับเอกสารทุกประการ',
  "Use the project's header colour": 'ใช้สีหัวคอลัมน์ของโปรเจกต์',
  'Choose what': 'เลือกว่า',
  'under.': 'จะอยู่ใต้อะไร',
  'Change in': 'เปลี่ยนใน',
  '. Your changes apply to all of them; runs that were already created keep their own copy of the steps.':
    '. การเปลี่ยนแปลงมีผลกับทุกเคส รอบทดสอบที่สร้างไปแล้วคงสำเนาขั้นตอนของตัวเองไว้',
  'To delete it, its': 'หากจะลบ',
  'are first copied into': 'จะถูกคัดลอกไปไว้ใน',
  'as ordinary steps. The cases keep the same steps; they simply stop following this shared set.':
    'เป็นขั้นตอนธรรมดาก่อน เคสยังมีขั้นตอนเหมือนเดิม เพียงไม่ตามชุดที่ใช้ร่วมกันนี้อีก',
  '· system ids like': '· id ของระบบ เช่น',
  "Extra columns of this suite's test cases. Fields marked “Show in table” appear as columns in the library.":
    'คอลัมน์เพิ่มเติมของเทสต์เคสในชุดทดสอบนี้ ฟิลด์ที่ติ๊ก “Show in table” จะแสดงเป็นคอลัมน์ในคลัง',
  '— all': '— ทั้งหมด',
  'of this suite in the release go to the person you pick. A run can still be changed one by one.':
    'ของชุดทดสอบนี้ในรุ่นที่ปล่อยจะตกเป็นของคนที่คุณเลือก ยังเปลี่ยนทีละรอบทดสอบได้',
  'Start from the blank controlled form': 'เริ่มจากแบบฟอร์มควบคุมเปล่า',
  'Type placeholders into the cells that should be filled, e.g.':
    'พิมพ์ placeholder ลงในเซลล์ที่ต้องการให้กรอก เช่น',
  'in the document-number cell or': 'ในเซลล์เลขที่เอกสาร หรือ',
  '. Everything else — logos, merged cells, print setup, signature boxes — stays exactly as in the form. Signature boxes stay blank for hand signing.':
    '. ส่วนอื่นทั้งหมด — โลโก้ เซลล์ที่รวม การตั้งค่าพิมพ์ ช่องลายเซ็น — คงตามแบบฟอร์มทุกประการ ช่องลายเซ็นเว้นว่างไว้สำหรับเซ็นด้วยมือ',
  'Repeat rows with tables': 'ทำแถวซ้ำด้วยตาราง',
  'A row that contains': 'แถวที่มี',
  'placeholders is repeated once per item. On the summary sheet, a row with':
    'placeholder จะถูกทำซ้ำหนึ่งแถวต่อหนึ่งรายการ ในชีตสรุป แถวที่มี',
  'lists every test run.': 'จะแสดงทุกรอบทดสอบ',
  'One sheet per run': 'หนึ่งชีตต่อหนึ่งรอบทดสอบ',
  "Name the per-run sheet as the template's run sheet (e.g.":
    'ตั้งชื่อชีตของรอบทดสอบเป็นชีตรอบทดสอบของแม่แบบ (เช่น',
  '). The export copies it once per run, renames each copy to the run code and removes the original. On it use':
    '). การส่งออกจะคัดลอกหนึ่งชีตต่อหนึ่งรอบทดสอบ เปลี่ยนชื่อสำเนาเป็นรหัสรอบทดสอบ และลบชีตต้นฉบับ ในชีตนั้นให้ใช้',
  'and one case row such as': 'และหนึ่งแถวเคส เช่น',
  'Merge section cells': 'รวมเซลล์ของหมวด',
  Put: 'ใส่',
  "in the section column to merge each section's cells vertically (":
    'ในคอลัมน์หมวดเพื่อรวมเซลล์ของแต่ละหมวดในแนวตั้ง (',
  'writes the name on the first row only).': 'จะเขียนชื่อเฉพาะแถวแรก)',
  'Upload the .xlsx and use': 'อัปโหลด .xlsx แล้วใช้',
  ': it lists the placeholders found, flags unknown ones (they would export as empty cells) and confirms that the run sheet exists.':
    ': ระบบจะแสดง placeholder ที่พบ ชี้อันที่ไม่รู้จัก (จะส่งออกเป็นเซลล์ว่าง) และยืนยันว่ามีชีตรอบทดสอบ',
};
