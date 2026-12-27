/** Thai wording of the confirmation dialogs. */
export const TH_CONFIRM: Readonly<Record<string, string>> = {
  'Delete {what}?': 'ลบ{what}?',
  'This cannot be undone.': 'ย้อนกลับไม่ได้',
  build: 'Build',
  defect: 'defect',
  device: 'อุปกรณ์',
  file: 'ไฟล์',
  release: 'รุ่นที่ปล่อย',
  requirement: 'ข้อกำหนด',
  run: 'รอบทดสอบ',
  session: 'เซสชัน',
  suite: 'ชุดทดสอบ',
  template: 'แม่แบบ',
  'test case': 'เทสต์เคส',
  'test plan': 'แผนการทดสอบ',
  topic: 'หัวข้อ',
  version: 'เวอร์ชัน',
  'the view': 'มุมมอง',
  'that case': 'เคสนั้น',
  'those {usage} cases': 'เคสเหล่านั้น {usage} เคส',
  Approve: 'อนุมัติ',
  'Archive project': 'เก็บโปรเจกต์ถาวร',
  'Cases in review become Ready. Selected cases that are not in review are skipped.':
    'เคสที่อยู่ในรีวิวจะเป็น Ready เคสที่เลือกแต่ไม่ได้อยู่ในรีวิวจะถูกข้าม',
  'Change my role': 'เปลี่ยนบทบาทของฉัน',
  'Change your own role?': 'เปลี่ยนบทบาทของคุณเองหรือไม่?',
  Clear: 'ล้าง',
  'Clear all signatures?': 'ล้างลายเซ็นทั้งหมดหรือไม่?',
  'Complete & lock': 'เสร็จสิ้นและล็อก',
  'Complete the plan and lock its results?': 'ปิดแผนและล็อกผลของแผนหรือไม่?',
  'Delete section': 'ลบหมวด',
  'Delete this comment?': 'ลบความคิดเห็นนี้หรือไม่?',
  'Deleted cases disappear from the library. Results already recorded in runs are kept.':
    'เคสที่ลบจะหายไปจากคลัง ผลที่บันทึกไว้ในรอบทดสอบแล้วจะคงอยู่',
  'Make, Check and Approve become empty; the document goes back to Draft.':
    'Make, Check และ Approve จะว่าง เอกสารกลับเป็น Draft',
  'No test case uses them. This cannot be undone.': 'ไม่มีเทสต์เคสที่ใช้ ย้อนกลับไม่ได้',
  'Nothing is deleted: the project stays readable for its members and you can restore it at any time. It is greyed out on the Projects page and no longer opened automatically.':
    'ไม่มีอะไรถูกลบ: สมาชิกยังอ่านโปรเจกต์ได้ และคุณกู้คืนได้ทุกเมื่อ โปรเจกต์จะเป็นสีเทาในหน้าโปรเจกต์และไม่เปิดอัตโนมัติอีก',
  Remove: 'เอาออก',
  'Remove connection': 'ลบการเชื่อมต่อ',
  'Remove link': 'ลบลิงก์',
  'Remove the Jira connection?': 'ลบการเชื่อมต่อ Jira หรือไม่?',
  'Remove the signed copy?': 'ลบสำเนาที่เซ็นหรือไม่?',
  'Remove this link?': 'ลบลิงก์นี้หรือไม่?',
  'Reopen the plan?': 'เปิดแผนซ้ำหรือไม่?',
  Reset: 'รีเซ็ต',
  'Revoke token': 'เพิกถอนโทเค็น',
  'Revoke tokens': 'เพิกถอนโทเค็น',
  'Runs, results and plan details become editable again. Export a new report after the changes.':
    'รอบทดสอบ ผล และรายละเอียดแผนจะแก้ไขได้อีกครั้ง ส่งออกรายงานใหม่หลังแก้ไข',
  'Save and remove': 'บันทึกและเอาออก',
  'Scripts and CI jobs that use their tokens stop working immediately. They can create new tokens on their API tokens page.':
    'สคริปต์และงาน CI ที่ใช้โทเค็นของเขาจะหยุดทำงานทันที เขาสร้างโทเค็นใหม่ได้ที่หน้า API tokens ของตัวเอง',
  'Scripts and CI jobs that use this token stop working immediately.':
    'สคริปต์และงาน CI ที่ใช้โทเค็นนี้จะหยุดทำงานทันที',
  'The cases become Ready. Use “Send back with a note” to return them instead.':
    'เคสจะเป็น Ready ใช้ “ส่งกลับพร้อมหมายเหตุ” เพื่อส่งเคสกลับแทน',
  'The comment is removed for everyone.': 'ความคิดเห็นจะถูกลบสำหรับทุกคน',
  'The comment, its replies and pictures are removed for everyone.':
    'ความคิดเห็น คำตอบ และรูปจะถูกลบสำหรับทุกคน',
  'The current result, actual result, remark, elapsed time and step results are cleared. Earlier results stay in the history.':
    'ผลปัจจุบัน ผลจริง หมายเหตุ เวลาที่ใช้ และผลของแต่ละขั้นตอนจะถูกล้าง ผลก่อนหน้ายังอยู่ในประวัติ',
  'The settings and the stored token are deleted. Defects keep the Jira keys already linked to them, but nothing can be created or synced until Jira is set up again.':
    'การตั้งค่าและโทเค็นที่เก็บไว้จะถูกลบ defect ยังคงคีย์ Jira ที่เชื่อมไว้ แต่จะสร้างหรือซิงก์อะไรไม่ได้จนกว่าจะตั้งค่า Jira ใหม่',
  'They can no longer sign in and are signed out now. Their results and defects are kept.':
    'เขาจะเข้าสู่ระบบไม่ได้อีกและถูกออกจากระบบทันที ผลและ defect ของเขายังคงอยู่',
  'They lose access to this project. Their results, comments and defects are kept.':
    'เขาจะเข้าโปรเจกต์นี้ไม่ได้อีก ผล ความคิดเห็น และ defect ของเขายังคงอยู่',
  'You will no longer be able to manage members, releases or suites of this project.':
    'คุณจะจัดการสมาชิก รุ่นที่ปล่อย หรือชุดทดสอบของโปรเจกต์นี้ไม่ได้อีก',
  'Approve {count}?': 'อนุมัติ {count} รายการหรือไม่?',
  'Archive {key}?': 'เก็บ {key} ถาวรหรือไม่?',
  'Deactivate {displayName}?': 'ปิดใช้งาน {displayName} หรือไม่?',
  'Delete section “{name}”?': 'ลบหมวด “{name}” หรือไม่?',
  'Delete shared steps “{name}”?': 'ลบขั้นตอนที่ใช้ร่วมกัน “{name}” หรือไม่?',
  'Delete {count}?': 'ลบ {count} รายการหรือไม่?',
  'Make {displayName} an administrator?': 'ให้ {displayName} เป็นผู้ดูแลระบบหรือไม่?',
  'Remove {count} from this run?': 'เอา {count} รายการออกจากรอบทดสอบนี้หรือไม่?',
  'Remove {displayName}?': 'เอา {displayName} ออกหรือไม่?',
  'Reset {displayId} to untested?': 'รีเซ็ต {displayId} เป็นยังไม่ทดสอบหรือไม่?',
  'Revoke all API tokens of {displayName}?': 'เพิกถอน API token ทั้งหมดของ {displayName} หรือไม่?',
  'Revoke “{name}”?': 'เพิกถอน “{name}” หรือไม่?',
  'Unlink {linked}?': 'เลิกเชื่อม {linked} หรือไม่?',
  '{displayName} is now an administrator.': '{displayName} เป็นผู้ดูแลระบบแล้ว',
  '{displayName} keeps only the roles given in each project.':
    '{displayName} คงเหลือเฉพาะบทบาทที่กำหนดในแต่ละโปรเจกต์',
  '{displayName} removed from {key}.': 'เอา {displayName} ออกจาก {key} แล้ว',
  '{displayName} was deactivated.': 'ปิดใช้งาน {displayName} แล้ว',
  '{key} unlinked from Jira.': 'เลิกเชื่อม {key} จาก Jira แล้ว',
  '{key} will no longer show the Jira issue. The issue itself stays in Jira.':
    '{key} จะไม่แสดงรายการ Jira อีก ตัวรายการยังอยู่ใน Jira',
  'To delete it, its {steps} are first copied into {cases} as ordinary steps. The cases keep the same steps; they simply stop following this shared set.':
    'หากจะลบ {steps} ของมันจะถูกคัดลอกไปไว้ใน {cases} เป็นขั้นตอนธรรมดาก่อน เคสยังมีขั้นตอนเหมือนเดิม เพียงไม่ตามชุดที่ใช้ร่วมกันนี้อีก',
};
