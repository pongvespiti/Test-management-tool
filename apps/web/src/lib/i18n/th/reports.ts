/** Thai wording of the Reports pages (trend, compare, coverage, defects, releases, traceability, schedule, summary). */
export const TH_REPORTS: Readonly<Record<string, string>> = {
  // Compare
  'Choose what to compare': 'เลือกสิ่งที่จะเปรียบเทียบ',
  'A run, or a build (the latest result of each case over its runs). Cases are matched by test case.':
    'รอบทดสอบหนึ่งรอบ หรือบิลด์หนึ่งบิลด์ (ผลล่าสุดของแต่ละเคสจากรอบทดสอบของบิลด์นั้น) จับคู่เคสตามเทสต์เคส',
  From: 'จาก',
  'Compare from': 'เปรียบเทียบจาก',
  'Earlier run or build': 'รอบทดสอบหรือบิลด์ก่อนหน้า',
  'No runs or builds': 'ไม่มีรอบทดสอบหรือบิลด์',
  To: 'ถึง',
  'Compare to': 'เปรียบเทียบกับ',
  'Later run or build': 'รอบทดสอบหรือบิลด์ถัดมา',
  'Pick two runs or two builds': 'เลือกรอบทดสอบสองรอบหรือบิลด์สองบิลด์',
  'You will see the cases that got worse, the ones that were fixed and the ones that were not run again.':
    'คุณจะเห็นเคสที่แย่ลง เคสที่แก้แล้ว และเคสที่ไม่ได้ทดสอบซ้ำ',
  'Export CSV': 'ส่งออก CSV',
  'No case matches this filter.': 'ไม่มีเคสที่ตรงกับตัวกรองนี้',
  Change: 'การเปลี่ยนแปลง',
  // By build
  'Choose the builds': 'เลือกบิลด์',
  'The latest result of each case on every chosen build, over all its runs. Pick two or more, oldest first.':
    'ผลล่าสุดของแต่ละเคสในทุกบิลด์ที่เลือก รวมทุกรอบทดสอบของบิลด์นั้น เลือกตั้งแต่สองบิลด์ขึ้นไป เรียงจากเก่าไปใหม่',
  Builds: 'บิลด์',
  'Builds to compare': 'บิลด์ที่จะเปรียบเทียบ',
  'Pick builds': 'เลือกบิลด์',
  'No builds': 'ไม่มีบิลด์',
  '{runs} runs': '{runs} รอบ',
  'Up to {max} builds, shown in the order you picked them.':
    'เลือกได้สูงสุด {max} บิลด์ แสดงตามลำดับที่เลือก',
  'Pick two or more builds': 'เลือกตั้งแต่สองบิลด์ขึ้นไป',
  'You will see, for every case, the latest result on each build and whether it got worse or was fixed.':
    'คุณจะเห็นผลล่าสุดของทุกเคสในแต่ละบิลด์ และดูว่าแย่ลงหรือแก้แล้ว',
  'Pass rate per build': 'อัตราผ่านของแต่ละบิลด์',
  '{ok} OK · {ng} NG · {blocked} Blocked': '{ok} OK · {ng} NG · {blocked} Blocked',
  'Latest result per build': 'ผลล่าสุดแยกตามบิลด์',
  '{cases} cases · {regression} regressions · {fixed} fixed':
    '{cases} เคส · แย่ลง {regression} · แก้แล้ว {fixed}',
  // Traceability filters
  'Filter references': 'กรองรายการอ้างอิง',
  'Search references, requirements and cases': 'ค้นหา reference, requirement และเคส',
  'Search references': 'ค้นหา reference',
  'All sources': 'ทุกแหล่ง',
  'Only written in cases': 'เขียนไว้ในเคสเท่านั้น',
  'Typed in': 'พิมพ์เอง',
  'All references': 'ทุกรายการ',
  'Needs attention': 'ต้องดู',
  'No case': 'ไม่มีเคส',
  Failing: 'ไม่ผ่าน',
  'Requirement changed': 'requirement เปลี่ยน',
  'Covered and passing': 'ครอบคลุมและผ่าน',
  '{shown} of {total}': '{shown} จาก {total}',
  'No reference matches these filters.': 'ไม่มี reference ที่ตรงกับตัวกรองนี้',
  // Coverage
  "Coverage compares each suite's test cases with the runs of the chosen release.":
    'ความครอบคลุมเปรียบเทียบเทสต์เคสของแต่ละชุดทดสอบกับรอบทดสอบของรุ่นที่ปล่อยที่เลือก',
  'Library cases that are not deprecated': 'เคสในคลังที่ยังไม่เลิกใช้',
  'In scope': 'อยู่ในขอบเขต',
  'Never run': 'ไม่เคยทดสอบ',
  'Cases without any run in this scope': 'เคสที่ไม่มีรอบทดสอบเลยในขอบเขตนี้',
  'Coverage per suite': 'ความครอบคลุมต่อชุดทดสอบ',
  'Latest result of each library case in the scope': 'ผลล่าสุดของแต่ละเคสในคลังที่อยู่ในขอบเขต',
  Passed: 'ผ่าน',
  'NG / blocked': 'NG / ถูกบล็อก',
  'By priority': 'ตามความสำคัญ',
  // Defects report
  'No defects in this scope': 'ไม่มี defect ในขอบเขตนี้',
  'Defects reported against this release (or the project) appear here.':
    'defect ที่แจ้งในรุ่นที่ปล่อยนี้ (หรือในโปรเจกต์) จะแสดงที่นี่',
  'New, open, in progress or reopened': 'ใหม่ เปิดอยู่ กำลังทำ หรือเปิดซ้ำ',
  'All defects': 'defect ทั้งหมด',
  'Any status, in this scope': 'ทุกสถานะในขอบเขตนี้',
  'Opened and closed per day': 'เปิดและปิดต่อวัน',
  'Open defects over time': 'defect ที่เปิดอยู่ตามเวลา',
  'Open at the end of each day': 'ที่ยังเปิดอยู่เมื่อสิ้นสุดแต่ละวัน',
  'Open by severity': 'ที่เปิดอยู่ตามความรุนแรง',
  'All defects in brackets': 'defect ทั้งหมดในวงเล็บ',
  'By status': 'ตามสถานะ',
  'Open by assignee': 'ที่เปิดอยู่ตามผู้รับผิดชอบ',
  'No open defects.': 'ไม่มี defect ที่เปิดอยู่',
  'Test cases with the most defects': 'เทสต์เคสที่มี defect มากที่สุด',
  'Library cases by number of linked defects (top 10)':
    'เคสในคลังเรียงตามจำนวน defect ที่เชื่อม (10 อันดับแรก)',
  'No defect is linked to a test case yet.': 'ยังไม่มี defect ที่เชื่อมกับเทสต์เคส',
  Date: 'วันที่',
  Opened: 'เปิด',
  'Open at end of day': 'ที่เปิดอยู่เมื่อสิ้นวัน',
  // Releases report
  'Group test plans and defects by firmware or product release to compare them here.':
    'จัดกลุ่มแผนการทดสอบและ defect ตามเฟิร์มแวร์หรือรุ่นของผลิตภัณฑ์ เพื่อเปรียบเทียบที่นี่',
  'Manage releases': 'จัดการรุ่นที่ปล่อย',
  'Pass rate by release': 'อัตราผ่านตามรุ่นที่ปล่อย',
  'Passed ÷ (passed + NG + blocked) over all results of the release; no bar = no results yet':
    'ผ่าน ÷ (ผ่าน + NG + ถูกบล็อก) จากผลทั้งหมดของรุ่น ถ้าไม่มีแท่งคือยังไม่มีผล',
  'Release comparison': 'เปรียบเทียบรุ่นที่ปล่อย',
  'Plans · runs': 'แผน · รอบทดสอบ',
  'Plan judgements': 'ผลตัดสินของแผน',
  'No run cases': 'ไม่มีเคสในรอบทดสอบ',
  '{defectsOpen} open': 'เปิดอยู่ {defectsOpen}',
  'of {defectsTotal}': 'จาก {defectsTotal}',
  '{none} pending': 'รอ {none}',
  // Reopens
  'Reopen counts appear once defects are reported and moved to Reopened.':
    'จำนวนการเปิดซ้ำจะแสดงเมื่อมี defect ที่ถูกย้ายไปสถานะ Reopened',
  'Reopened defects': 'defect ที่ถูกเปิดซ้ำ',
  'Times reopened': 'จำนวนครั้งที่เปิดซ้ำ',
  'Every change of status to Reopened': 'ทุกครั้งที่เปลี่ยนสถานะเป็น Reopened',
  'Reopened 2+ times': 'เปิดซ้ำ 2 ครั้งขึ้นไป',
  'Defects that keep coming back': 'defect ที่กลับมาซ้ำๆ',
  'Reopens per reopened defect': 'จำนวนการเปิดซ้ำต่อ defect ที่ถูกเปิดซ้ำ',
  'By release': 'ตามรุ่นที่ปล่อย',
  'By build': 'ตามบิลด์',
  'The build the defect was found in': 'บิลด์ที่พบ defect',
  'By platform': 'ตามแพลตฟอร์ม',
  'Platform of the first run linked to the defect': 'แพลตฟอร์มของรอบทดสอบแรกที่เชื่อมกับ defect',
  'By topic': 'ตามหัวข้อ',
  'Topic of the first run linked to the defect': 'หัวข้อของรอบทดสอบแรกที่เชื่อมกับ defect',
  'Times reopened (reopened of all defects)':
    'จำนวนครั้งที่เปิดซ้ำ (defect ที่ถูกเปิดซ้ำจากทั้งหมด)',
  'No defects.': 'ไม่มี defect',
  'Reopened 2 or more times': 'เปิดซ้ำ 2 ครั้งขึ้นไป',
  'Most reopens first': 'เปิดซ้ำมากที่สุดก่อน',
  'No defect has been reopened more than once.': 'ไม่มี defect ที่ถูกเปิดซ้ำเกินหนึ่งครั้ง',
  Reopens: 'การเปิดซ้ำ',
  'Last reopened': 'เปิดซ้ำล่าสุด',
  Platform: 'แพลตฟอร์ม',
  // Chart controls and saved views
  Legend: 'คำอธิบายสี',
  'View as': 'แสดงเป็น',
  Chart: 'แผนภูมิ',
  Table: 'ตาราง',
  'Report scope': 'ขอบเขตรายงาน',
  'All plans of the release': 'ทุกแผนของรุ่นที่ปล่อย',
  'Saved views': 'มุมมองที่บันทึกไว้',
  'No saved views': 'ไม่มีมุมมองที่บันทึกไว้',
  'Save view…': 'บันทึกมุมมอง…',
  'Save this view': 'บันทึกมุมมองนี้',
  'Keeps the rows, columns and filters you chose now, so you can come back to them in one click.':
    'เก็บแถว คอลัมน์ และตัวกรองที่คุณเลือกตอนนี้ไว้ เพื่อกลับมาเปิดได้ในคลิกเดียว',
  'Share with everyone in the project': 'แชร์ให้ทุกคนในโปรเจกต์',
  'Save view': 'บันทึกมุมมอง',
  // Schedule
  'Nothing on the calendar yet': 'ยังไม่มีอะไรในปฏิทิน',
  'Give a plan a start date and a due date (and runs their own due dates) and they appear here as bars.':
    'กำหนดวันเริ่มและกำหนดส่งให้แผน (และกำหนดส่งให้รอบทดสอบ) แล้วจะแสดงที่นี่เป็นแท่ง',
  "A run runs from the start date of its plan to its due date (or the plan's).":
    'รอบทดสอบเริ่มตามวันเริ่มของแผน จนถึงกำหนดส่งของตัวเอง (หรือของแผน)',
  'Group rows': 'จัดกลุ่มแถว',
  'Without dates': 'ไม่มีวันที่',
  'These runs have no start and no due date, so they have no bar.':
    'รอบทดสอบเหล่านี้ไม่มีวันเริ่มและกำหนดส่ง จึงไม่มีแท่ง',
  'Runs without dates': 'รอบทดสอบที่ไม่มีวันที่',
  // Summary
  'Summary report type': 'ชนิดรายงานสรุป',
  'Pick any dimensions for the rows and the columns, e.g. Unit × Mobile × OS ver.':
    'เลือกมิติใดก็ได้สำหรับแถวและคอลัมน์ เช่น ยูนิต × มือถือ × เวอร์ชัน OS',
  "One topic in the team's summary sheet: groups A, B, C, texts and Excel.":
    'หนึ่งหัวข้อในชีตสรุปของทีม: กลุ่ม A, B, C ข้อความ และ Excel',
  'Choose what to see': 'เลือกสิ่งที่จะดู',
  'Nest any dimensions on the rows and the columns, and keep only the values you care about.':
    'ซ้อนมิติใดก็ได้ในแถวและคอลัมน์ และเก็บเฉพาะค่าที่คุณสนใจ',
  'No runs in this scope': 'ไม่มีรอบทดสอบในขอบเขตนี้',
  'Runs appear here once a plan has runs with their environment filled in.':
    'รอบทดสอบจะแสดงที่นี่เมื่อแผนมีรอบทดสอบที่กรอกสภาพแวดล้อมแล้ว',
  'Add a dimension': 'เพิ่มมิติ',
  'One row': 'หนึ่งแถว',
  'Swap rows and columns': 'สลับแถวกับคอลัมน์',
  Columns: 'คอลัมน์',
  'Result counts': 'จำนวนผล',
  'Only runs where': 'เฉพาะรอบทดสอบที่',
  'No run matches these filters': 'ไม่มีรอบทดสอบที่ตรงกับตัวกรองเหล่านี้',
  'All runs in the scope': 'ทุกรอบทดสอบในขอบเขต',
  'OK and OK w/ cond. over OK, NG and Blocked':
    'OK และ OK แบบมีเงื่อนไข เทียบกับ OK, NG และถูกบล็อก',
  'Run cases': 'เคสในรอบทดสอบ',
  'Show in the cells': 'แสดงในเซลล์',
  'All test runs': 'ทุกรอบการทดสอบ',
  // Traceability
  'No references yet': 'ยังไม่มีข้ออ้างอิง',
  'Add requirements (Excel, Jira or by hand) and link cases to them, or write requirement ids, Jira keys or spec numbers in the References field of a test case.':
    'เพิ่มข้อกำหนด (จาก Excel, Jira หรือพิมพ์เอง) แล้วเชื่อมเคสเข้ากับข้อกำหนด หรือเขียน id ข้อกำหนด คีย์ Jira หรือเลขสเปกในช่อง References ของเทสต์เคส',
  'Written in the cases of the project': 'ที่เขียนไว้ในเคสของโปรเจกต์',
  'Need attention': 'ต้องดูแล',
  'No case, failed, open defect, or never run':
    'ไม่มีเคส ไม่ผ่าน มี defect ที่เปิดอยู่ หรือไม่เคยทดสอบ',
  'Cases without reference': 'เคสที่ไม่มีข้ออ้างอิง',
  'Reference → cases → latest result → defects': 'ข้ออ้างอิง → เคส → ผลล่าสุด → defect',
  'Spellings such as “req 1” and “REQ-1” count as one reference.':
    'การสะกดอย่าง “req 1” และ “REQ-1” นับเป็นข้ออ้างอิงเดียวกัน',
  'Nothing needs attention in this scope.': 'ไม่มีอะไรต้องดูแลในขอบเขตนี้',
  'No case tests it': 'ไม่มีเคสที่ทดสอบข้อนี้',
  'No case is linked to {reference} or cites it in its References.':
    'ไม่มีเคสที่เชื่อมกับ {reference} หรืออ้างถึงในช่อง References',
  // Trend
  'Remaining untested': 'ที่เหลือยังไม่ทดสอบ',
  Remaining: 'คงเหลือ',
  'No run cases in this scope': 'ไม่มีเคสในรอบทดสอบในขอบเขตนี้',
  'Create runs in a test plan of this release (or choose another scope) to see the trend.':
    'สร้างรอบทดสอบในแผนของรุ่นที่ปล่อยนี้ (หรือเลือกขอบเขตอื่น) เพื่อดูแนวโน้ม',
  'Run cases in scope': 'เคสในรอบทดสอบที่อยู่ในขอบเขต',
  'Current runs of the plans in scope': 'รอบทดสอบปัจจุบันของแผนที่อยู่ในขอบเขต',
  'Results recorded {period}': 'ผลที่บันทึก {period}',
  'Latest result per run case · N/A and N/T excluded':
    'ผลล่าสุดต่อเคสในรอบทดสอบ · ไม่รวม N/A และ N/T',
  'Remaining untested (burndown)': 'ที่เหลือยังไม่ทดสอบ (burndown)',
  'Run cases without a result at the end of each day':
    'เคสในรอบทดสอบที่ยังไม่มีผลเมื่อสิ้นสุดแต่ละวัน',
  'Latest result per run case at the end of each day':
    'ผลล่าสุดต่อเคสในรอบทดสอบเมื่อสิ้นสุดแต่ละวัน',
  'Sum of the estimates of the untested cases': 'ผลรวมเวลาโดยประมาณของเคสที่ยังไม่ทดสอบ',
  'Est. left': 'เวลาที่เหลือ',
  'Est. remaining': 'เวลาที่เหลือโดยประมาณ',
  'Results recorded in the last 7 days': 'ผลที่บันทึกใน 7 วันที่ผ่านมา',
  '7 days': '7 วัน',
  'Last 7 days': '7 วันที่ผ่านมา',
};
