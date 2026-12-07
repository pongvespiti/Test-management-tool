/** Thai wording of Requirements, Case reviews, Shared steps and Suites & fields. */
export const TH_LIBRARY: Readonly<Record<string, string>> = {
  // Requirements
  'Import requirements from Excel or CSV': 'นำเข้าข้อกำหนดจาก Excel หรือ CSV',
  'One requirement per row. An ID that already exists is updated (or left alone — you choose). Requirements that came from Jira are never overwritten.':
    'หนึ่งแถวต่อหนึ่งข้อกำหนด ID ที่มีอยู่แล้วจะถูกอัปเดต (หรือปล่อยไว้ตามที่คุณเลือก) ข้อกำหนดที่มาจาก Jira จะไม่ถูกเขียนทับ',
  'Another file': 'ไฟล์อื่น',
  'Not in the file': 'ไม่อยู่ในไฟล์',
  'An ID that exists already': 'ID ที่มีอยู่แล้ว',
  'Existing IDs': 'ID ที่มีอยู่',
  Import: 'นำเข้า',
  'Import preview': 'ตัวอย่างการนำเข้า',
  'What happens': 'จะเกิดอะไรขึ้น',
  'Read requirements from Jira': 'อ่านข้อกำหนดจาก Jira',
  'Each issue becomes a requirement with its summary, description and status. Jira is only read, never changed. Read again later to refresh the status.':
    'แต่ละรายการใน Jira จะกลายเป็นข้อกำหนดพร้อมสรุป รายละเอียด และสถานะ ระบบอ่านจาก Jira เท่านั้นและไม่แก้ไขอะไร อ่านอีกครั้งภายหลังเพื่ออัปเดตสถานะ',
  'How to choose issues': 'วิธีเลือกรายการ',
  'Issue keys': 'คีย์ของรายการ',
  'JQL search': 'ค้นหาด้วย JQL',
  'IOT-12, IOT-13 …  (up to 100)': 'IOT-12, IOT-13 … (ได้สูงสุด 100)',
  'The first 200 issues found are read.': 'จะอ่าน 200 รายการแรกที่พบ',
  'Read from Jira': 'อ่านจาก Jira',
  'Link cases to {key}': 'เชื่อมเคสกับ {key}',
  'Search the library by title or code and tick the cases that test this requirement.':
    'ค้นหาในคลังด้วยชื่อหรือรหัส แล้วติ๊กเคสที่ทดสอบข้อกำหนดนี้',
  'Search cases': 'ค้นหาเคส',
  'Search cases by title or code': 'ค้นหาเคสด้วยชื่อหรือรหัส',
  'No cases match.': 'ไม่มีเคสที่ตรงกัน',
  'Search results': 'ผลการค้นหา',
  'Type at least {CASE_SEARCH_MIN_LENGTH} characters to search.':
    'พิมพ์อย่างน้อย {CASE_SEARCH_MIN_LENGTH} ตัวอักษรเพื่อค้นหา',
  'Linked ({size})': 'ที่เชื่อมแล้ว ({size})',
  'No cases linked.': 'ยังไม่ได้เชื่อมเคส',
  'Linked cases': 'เคสที่เชื่อม',
  'Save links': 'บันทึกการเชื่อม',
  Requirement: 'ข้อกำหนด',
  'Requirement details': 'รายละเอียดข้อกำหนด',
  'Cases are still correct': 'เคสยังถูกต้องอยู่',
  'Jira status: {externalStatus}': 'สถานะใน Jira: {externalStatus}',
  'Open in Jira': 'เปิดใน Jira',
  'No description.': 'ไม่มีคำอธิบาย',
  'Source document': 'เอกสารต้นทาง',
  'Cases ({count})': 'เคส ({count})',
  'No case tests this requirement yet. Link cases here, or write “{key}” in a case’s References.':
    'ยังไม่มีเคสที่ทดสอบข้อกำหนดนี้ เชื่อมเคสที่นี่ หรือเขียน “{key}” ในช่อง References ของเคส',
  'Delete requirement': 'ลบข้อกำหนด',
  'Link cases': 'เชื่อมเคส',
  'New requirement': 'ข้อกำหนดใหม่',
  'The ID, title and description come from Jira. Read from Jira again to refresh them.':
    'ID ชื่อ และรายละเอียดมาจาก Jira อ่านจาก Jira อีกครั้งเพื่ออัปเดต',
  'Test cases cite a requirement by writing its ID in their References field.':
    'เทสต์เคสอ้างถึงข้อกำหนดโดยเขียน ID ของข้อกำหนดในช่อง References',
  'REQ-12, IOT-345, 3.2.1 …': 'REQ-12, IOT-345, 3.2.1 …',
  'Spec v3 §4.1, meeting minutes 2026-10-01 …': 'สเปก v3 ข้อ 4.1, รายงานการประชุม 2026-10-01 …',
  'Where the full text lives when it is a PDF or minutes — written here as a reference.':
    'ที่เก็บข้อความฉบับเต็มเมื่อเป็น PDF หรือรายงานการประชุม — เขียนไว้ที่นี่เป็นข้ออ้างอิง',
  'Add requirement': 'เพิ่มข้อกำหนด',
  'What the product must do, from Excel, Jira or typed in — each one shows the cases that test it':
    'สิ่งที่ผลิตภัณฑ์ต้องทำได้ จาก Excel, Jira หรือพิมพ์เอง — แต่ละข้อแสดงเคสที่ทดสอบข้อนั้น',
  'Import Excel': 'นำเข้า Excel',
  'Refresh from Jira': 'อัปเดตจาก Jira',
  'Requirement filters': 'ตัวกรองข้อกำหนด',
  'Search requirements': 'ค้นหาข้อกำหนด',
  'Search by ID or title': 'ค้นหาด้วย ID หรือชื่อ',
  'No requirements match': 'ไม่มีข้อกำหนดที่ตรงกัน',
  'Import them from an Excel sheet, read them from Jira, or add one by hand. Then link cases, or write the requirement ID in a case’s References.':
    'นำเข้าจากชีต Excel อ่านจาก Jira หรือเพิ่มเอง จากนั้นเชื่อมเคส หรือเขียน ID ข้อกำหนดในช่อง References ของเคส',
  'Jira status': 'สถานะใน Jira',
  'The text changed — check the cases': 'ข้อความเปลี่ยน — ตรวจเคส',
  'No case tests this requirement': 'ไม่มีเคสที่ทดสอบข้อกำหนดนี้',
  // Case reviews
  'Loading the review queue…': 'กำลังโหลดคิวรีวิว…',
  'Reviews could not be loaded': 'โหลดรีวิวไม่ได้',
  'No test cases are waiting for review': 'ไม่มีเทสต์เคสที่รอรีวิว',
  'Cases assigned to you or to any lead show up here when someone submits them.':
    'เคสที่มอบให้คุณหรือหัวหน้าทีมคนใดก็ได้จะแสดงที่นี่เมื่อมีคนส่งรีวิว',
  'Testers send cases here with “Submit for review” in the case panel or the bulk actions of the test case library.':
    'ผู้ทดสอบส่งเคสมาที่นี่ด้วย “Submit for review” ในแผงของเคส หรือจากการดำเนินการหลายเคสในคลังเทสต์เคส',
  'Open the test case library': 'เปิดคลังเทสต์เคส',
  'Select all cases in the queue': 'เลือกทุกเคสในคิว',
  Requested: 'ขอรีวิวเมื่อ',
  'Test cases waiting for a lead’s approval. Only approved cases become Ready.':
    'เทสต์เคสที่รอหัวหน้าทีมอนุมัติ เฉพาะเคสที่อนุมัติแล้วเท่านั้นที่เป็น Ready',
  'Test cases waiting for a lead’s approval.': 'เทสต์เคสที่รอหัวหน้าทีมอนุมัติ',
  'Which cases to show': 'เคสที่จะแสดง',
  'Assigned to you, or to any lead': 'มอบให้คุณ หรือหัวหน้าทีมคนใดก็ได้',
  'Approve selected': 'อนุมัติที่เลือก',
  // Shared steps
  'Close details': 'ปิดรายละเอียด',
  'No test case uses these steps yet. Insert them from the case editor (“Steps” template → “Insert shared steps…”).':
    'ยังไม่มีเทสต์เคสที่ใช้ขั้นตอนชุดนี้ ใส่ได้จากหน้าแก้ไขเคส (แม่แบบ “Steps” → “Insert shared steps…”)',
  'Another person saved these shared steps while you were editing. Load their version to continue (copy your text first if you need it), or cancel.':
    'มีคนอื่นบันทึกขั้นตอนชุดนี้ระหว่างที่คุณแก้ไข โหลดเวอร์ชันของเขาเพื่อทำต่อ (คัดลอกข้อความของคุณไว้ก่อนถ้าต้องการ) หรือยกเลิก',
  'Log in to the ACS app': 'เข้าสู่ระบบแอป ACS',
  'Optional — when to use these steps, test data, prerequisites':
    'ไม่บังคับ — ใช้ขั้นตอนเหล่านี้เมื่อไร ข้อมูลทดสอบ เงื่อนไขก่อนทดสอบ',
  'Create shared steps': 'สร้างขั้นตอนที่ใช้ร่วมกัน',
  'Runs that were already created are not affected.': 'รอบทดสอบที่สร้างไปแล้วไม่ได้รับผลกระทบ',
  'Loading shared steps…': 'กำลังโหลดขั้นตอนที่ใช้ร่วมกัน…',
  'Write steps that many cases repeat once — e.g. “Log in to the ACS app” or “Pair the Wi-Fi adapter” — and insert them into step-by-step cases.':
    'เขียนขั้นตอนที่หลายเคสทำซ้ำไว้ครั้งเดียว เช่น “เข้าสู่ระบบแอป ACS” หรือ “จับคู่อะแดปเตอร์ Wi-Fi” แล้วใส่ในเคสแบบทีละขั้นตอน',
  'No shared steps match': 'ไม่มีขั้นตอนที่ใช้ร่วมกันที่ตรงกัน',
  'Change the search text.': 'ลองเปลี่ยนคำค้นหา',
  'Used by': 'ใช้โดย',
  'Reusable step sets (log in, pair the adapter …) that step-by-step test cases include. Editing a set updates every case that uses it.':
    'ชุดขั้นตอนที่ใช้ซ้ำได้ (เข้าสู่ระบบ จับคู่อะแดปเตอร์ …) ที่เทสต์เคสแบบทีละขั้นตอนนำไปรวม เมื่อแก้ชุด ทุกเคสที่ใช้จะเปลี่ยนตาม',
  'Search names and step text': 'ค้นหาชื่อและข้อความในขั้นตอน',
  'New shared steps': 'ขั้นตอนที่ใช้ร่วมกันใหม่',
  // Suites & fields
  'Suites of one topic are listed together (e.g. one suite per unit model). Empty = the suite name.':
    'ชุดทดสอบของหัวข้อเดียวกันจะแสดงรวมกัน (เช่น หนึ่งชุดต่อหนึ่งรุ่นยูนิต) ถ้าว่างจะใช้ชื่อชุดทดสอบ',
  'Create suite': 'สร้างชุดทดสอบ',
  'A suite is one family of test cases, usually one Excel workbook (e.g. Unit operation test, Modbus system test).':
    'ชุดทดสอบคือเทสต์เคสหนึ่งกลุ่ม ปกติเป็นไฟล์ Excel หนึ่งไฟล์ (เช่น Unit operation test, Modbus system test)',
  'No environment labels. Add the items your reports list under “Test environment”, e.g. Indoor unit model, Adapter FW version, Modbus master.':
    'ยังไม่มีป้ายสภาพแวดล้อม เพิ่มรายการที่รายงานของคุณระบุใต้ “Test environment” เช่น รุ่นยูนิตภายใน เวอร์ชัน FW ของอะแดปเตอร์ Modbus master',
  'Add label': 'เพิ่มป้าย',
  'Paste a list…': 'วางรายการ…',
  'One label per line': 'หนึ่งป้ายต่อหนึ่งบรรทัด',
  'Copy the label column from Excel and paste it here': 'คัดลอกคอลัมน์ป้ายจาก Excel แล้ววางที่นี่',
  'Add labels': 'เพิ่มป้าย',
  'No custom fields. Add fields for extra columns of your Excel sheets (e.g. Test ID, Register address, Setting value).':
    'ยังไม่มีฟิลด์กำหนดเอง เพิ่มฟิลด์สำหรับคอลัมน์เพิ่มเติมในชีต Excel ของคุณ (เช่น Test ID, Register address, Setting value)',
  Label: 'ป้าย',
  'The key of a saved field cannot change': 'เปลี่ยนคีย์ของฟิลด์ที่บันทึกแล้วไม่ได้',
  'Show in table': 'แสดงในตาราง',
  Options: 'ตัวเลือก',
  'Add option': 'เพิ่มตัวเลือก',
  'Press Enter after each option': 'กด Enter หลังพิมพ์แต่ละตัวเลือก',
  'Add field': 'เพิ่มฟิลด์',
  'More suite actions': 'การดำเนินการอื่นของชุดทดสอบ',
  'Export cases (.xlsx)': 'ส่งออกเคส (.xlsx)',
  'Restore suite': 'กู้คืนชุดทดสอบ',
  'Archive suite': 'เก็บชุดทดสอบถาวร',
  'Delete suite': 'ลบชุดทดสอบ',
  '1–10 letters/digits': 'ตัวอักษรหรือตัวเลข 1–10 ตัว',
  'Suites of one topic are listed together, e.g. one suite per unit model under “Adapter operation test”. Empty = the suite name.':
    'ชุดทดสอบของหัวข้อเดียวกันจะแสดงรวมกัน เช่น หนึ่งชุดต่อหนึ่งรุ่นยูนิตใต้ “Adapter operation test” ถ้าว่างจะใช้ชื่อชุดทดสอบ',
  'Environment template': 'แม่แบบสภาพแวดล้อม',
  'Labels a tester fills in for every test run of this suite (shown in the run header and the exported report).':
    'ป้ายที่ผู้ทดสอบกรอกในทุกรอบทดสอบของชุดนี้ (แสดงในหัวของรอบทดสอบและในรายงานที่ส่งออก)',
  'All changes saved.': 'บันทึกการเปลี่ยนแปลงทั้งหมดแล้ว',
  'Save suite': 'บันทึกชุดทดสอบ',
  'Create a suite for each family of test cases, or import an Excel workbook to create one.':
    'สร้างชุดทดสอบสำหรับเทสต์เคสแต่ละกลุ่ม หรือนำเข้าไฟล์ Excel เพื่อสร้าง',
  '· {caseCount} cases · {count} fields': '· {caseCount} เคส · {count} ฟิลด์',
  'Show archived ({archivedCount})': 'แสดงที่เก็บถาวร ({archivedCount})',
  'Select a suite': 'เลือกชุดทดสอบ',
  'Requested by': 'ขอรีวิวโดย',
  'not used': 'ยังไม่มีเคสใช้',
};
