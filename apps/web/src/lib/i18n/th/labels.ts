/** Thai wording of the names `@tmt/shared` gives to statuses, priorities, roles and kinds. */
export const TH_LABELS: Readonly<Record<string, string>> = {
  // Test case: status and priority
  Draft: 'ฉบับร่าง',
  'In review': 'อยู่ระหว่างตรวจทาน',
  Ready: 'พร้อมใช้',
  Critical: 'วิกฤต',
  High: 'สูง',
  Medium: 'กลาง',
  Low: 'ต่ำ',
  // Defects
  New: 'ใหม่',
  Open: 'เปิดอยู่',
  Assigned: 'มอบหมายแล้ว',
  'Ready for Verification': 'พร้อมตรวจสอบ',
  'In progress': 'กำลังดำเนินการ',
  'Not started': 'ยังไม่เริ่ม',
  Rejected: 'ปฏิเสธแล้ว',
  Reopened: 'เปิดใหม่',
  Major: 'ร้ายแรง',
  Minor: 'เล็กน้อย',
  Trivial: 'จิ๊บจ๊อย',
  // Results (OK / NG codes stay as the team writes them)
  Blocked: 'ถูกบล็อก',
  Pass: 'ผ่าน',
  // Exploratory sessions
  Planned: 'วางแผนไว้',
  'Bug found': 'พบบั๊ก',
  Idea: 'ไอเดีย',
  Question: 'คำถาม',
  // Roles and result sources
  Lead: 'หัวหน้าทีม (lead)',
  Viewer: 'ผู้ดู',
  Developer: 'นักพัฒนา',
  Manual: 'บันทึกเอง',
  'Bulk update': 'อัปเดตหลายรายการ',
  'JUnit import': 'นำเข้า JUnit',
  // Devices, stands
  'AC unit': 'เครื่องปรับอากาศ',
  Router: 'เราเตอร์',
  Other: 'อื่น ๆ',
  Setup: 'เตรียมการ',
  Available: 'ว่าง',
  'In use': 'กำลังใช้',
  'In repair': 'กำลังซ่อม',
  Install: 'ติดตั้ง',
  Uninstall: 'ถอนการติดตั้ง',
  Replace: 'เปลี่ยน',
  'Other work': 'งานอื่น ๆ',
  Accepted: 'รับแล้ว',
  Cancelled: 'ยกเลิกแล้ว',
  'Stand problem': 'ปัญหาที่สแตนด์',
  // Notifications
  'Report approved': 'รายงานได้รับอนุมัติ',
  'Report changed after approval': 'รายงานถูกแก้หลังอนุมัติ',
  'Report comment': 'ความคิดเห็นในรายงาน',
  // Requirements and report modes
  'Requirement ID': 'รหัสข้อกำหนด',
  'Source / document': 'แหล่งที่มา / เอกสาร',
  'One report per sub-topic (a sheet per test run)':
    'หนึ่งรายงานต่อหนึ่ง Sub topic (หนึ่งชีตต่อรอบทดสอบ)',
  'One report per test run (sub-topic × configuration)':
    'หนึ่งรายงานต่อหนึ่งรอบทดสอบ (Sub topic × การตั้งค่า)',
};
