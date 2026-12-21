/** Thai wording of the Dashboard. */
export const TH_DASHBOARD: Readonly<Record<string, string>> = {
  'Results by build': 'ผลตาม Build',
  'No builds yet': 'ยังไม่มี Build',
  'Add builds on the Releases page, then choose one on each test run.':
    'เพิ่ม Build ที่หน้ารุ่นที่ปล่อย แล้วเลือก Build ในแต่ละรอบทดสอบ',
  'Test runs': 'รอบการทดสอบ',
  'Not tested yet': 'ยังไม่ทดสอบ',
  'Needs attention — NG & conditional results': 'ต้องดูแล — ผล NG และผ่านแบบมีเงื่อนไข',
  'Open plans': 'แผนที่ยังเปิดอยู่',
  'Nothing needs attention': 'ไม่มีอะไรต้องดูแล',
  'No defect linked': 'ยังไม่มี defect ที่เชื่อม',
  'View all': 'ดูทั้งหมด',
  'No open defects': 'ไม่มี defect ที่เปิดอยู่',
  'Show the current release': 'แสดงรุ่นที่ปล่อยปัจจุบัน',
  'All test plans of the project (no releases yet)':
    'แผนการทดสอบทั้งหมดของโปรเจกต์ (ยังไม่มีรุ่นที่ปล่อย)',
  'Test plans in this release': 'แผนการทดสอบในรุ่นนี้',
  'No test plans in this release yet': 'ยังไม่มีแผนการทดสอบในรุ่นนี้',
  'A test plan holds the Doc No., purpose and judgement criteria of one test report, with a run per configuration.':
    'แผนการทดสอบเก็บเลขที่เอกสาร วัตถุประสงค์ และเกณฑ์ตัดสินของรายงานหนึ่งฉบับ โดยมีรอบทดสอบต่อหนึ่งชุดการตั้งค่า',
  'Results recorded per day and run cases still untested (burndown)':
    'ผลที่บันทึกต่อวันและเคสในรอบทดสอบที่ยังไม่ทดสอบ (burndown)',
  'No run cases yet': 'ยังไม่มีเคสในรอบทดสอบ',
  'The trend appears once the plans have runs.': 'แนวโน้มจะแสดงเมื่อแผนมีรอบทดสอบ',
  'Nothing was executed and nothing is waiting. Reports show longer periods.':
    'ไม่มีการทดสอบและไม่มีอะไรรออยู่ รายงานแสดงช่วงเวลาที่ยาวกว่านี้ได้',
  '· {total} run cases in scope': '· {total} เคสในรอบทดสอบที่อยู่ในขอบเขต',
  Workload: 'ภาระงาน',
  'Open plans · effective assignee': 'แผนที่เปิดอยู่ · ผู้รับผิดชอบจริง',
  'Team page': 'หน้าทีม',
  'No open work': 'ไม่มีงานค้าง',
  'No untested run cases in plans that are still open.':
    'ไม่มีเคสที่ยังไม่ทดสอบในแผนที่ยังเปิดอยู่',
  'Key figures': 'ตัวเลขสำคัญ',
  'Execution progress': 'ความคืบหน้าการทดสอบ',
  'Passed ÷ (passed + NG + blocked) · N/A and N/T excluded':
    'ผ่าน ÷ (ผ่าน + NG + ถูกบล็อก) · ไม่รวม N/A และ N/T',
  'Requirements covered': 'ข้อกำหนดที่มีเคสครอบคลุม',
  Traceability: 'ความสัมพันธ์ของข้อกำหนดกับเคส (Traceability)',
  'Release readiness': 'ความพร้อมของรุ่นที่ปล่อย',
  'Untested cases of the open test plans against the release end date.':
    'เคสที่ยังไม่ทดสอบของแผนที่เปิดอยู่เทียบกับวันสิ้นสุดของรุ่นที่ปล่อย',
  'Estimated time left': 'เวลาที่เหลือโดยประมาณ',
  Pace: 'ความเร็ว',
  'Days to the end date': 'จำนวนวันถึงวันสิ้นสุด',
  '{blockers} critical or major open defects':
    'defect ระดับ critical หรือ major ที่เปิดอยู่ {blockers} รายการ',
  'critical or major open defects': 'defect ระดับ critical หรือ major ที่เปิดอยู่',
  'NG results': 'ผล NG',
  'fixes waiting for a retest': 'การแก้ไขที่รอทดสอบซ้ำ',
  'Waiting for retest:': 'รอทดสอบซ้ำ:',
  'no resolved defect is waiting for a retest on its fix build.':
    'ไม่มี defect ที่แก้แล้วและรอทดสอบซ้ำบน Build ที่แก้',
  'Waiting for retest': 'รอทดสอบซ้ำ',
  'To verify': 'รอตรวจสอบ',
  'Resolved defects with a fix build whose failed cases are not tested on that build yet.':
    'defect ที่แก้แล้วและมี Build ที่แก้ แต่เคสที่ไม่ผ่านยังไม่ถูกทดสอบบน Build นั้น',
  'Showing {count} of {total} defects (most severe first).':
    'แสดง {count} จาก {total} defect (รุนแรงที่สุดก่อน)',
  'fixed in': 'แก้ไขใน Build',
  'in {code}': 'ใน {code}',
  'Plan completed — reopen it to add a retest run':
    'แผนเสร็จแล้ว — เปิดแผนอีกครั้งเพื่อเพิ่มรอบทดสอบซ้ำ',
  'Create retest run': 'สร้างรอบทดสอบซ้ำ',
  'Retest runs exist; record their results to close this.':
    'มีรอบทดสอบซ้ำแล้ว บันทึกผลเพื่อปิดรายการนี้',
  'Test ID of the retest run': 'Test ID ของรอบทดสอบซ้ำ',
  'Added to the same test plan, linked to {runCode}.':
    'เพิ่มในแผนการทดสอบเดียวกัน และเชื่อมกับ {runCode}',
  'Retest on {name}': 'ทดสอบซ้ำบน {name}',
  'Progress by test topic': 'ความคืบหน้าตามหัวข้อทดสอบ',
  'Runs of the plans in scope grouped by the topic of their suite':
    'รอบทดสอบของแผนที่อยู่ในขอบเขต จัดกลุ่มตามหัวข้อของชุดทดสอบ',
  'Each run belongs to a suite; suites with the same topic are counted together.':
    'แต่ละรอบทดสอบอยู่ในชุดทดสอบหนึ่งชุด ชุดที่มีหัวข้อเดียวกันจะนับรวมกัน',
  State: 'สถานะ',
  'Next due': 'ครบกำหนดถัดไป',
  'Due soon & overdue runs': 'รอบทดสอบที่ใกล้ถึงกำหนดและเลยกำหนด',
  'Open runs due within 2 days or already late':
    'รอบทดสอบที่เปิดอยู่ ครบกำหนดใน 2 วันหรือเลยกำหนดแล้ว',
  'Nothing is due': 'ไม่มีอะไรครบกำหนด',
  'Runs with a due date show up here 2 days before it, and stay while they are late.':
    'รอบทดสอบที่มีกำหนดส่งจะแสดงที่นี่ก่อนถึงกำหนด 2 วัน และอยู่ต่อจนกว่าจะทำเสร็จ',
  'Showing {count} of {total} runs (most overdue first).':
    'แสดง {count} จาก {total} รอบ (เลยกำหนดนานที่สุดก่อน)',
};
