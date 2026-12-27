/** Thai wording of app support: the pill, the tab "Status and app plan" and the change panel. */
export const TH_CATALOG_APP_SUPPORT: Readonly<Record<string, string>> = {
  // Pill
  'Supported since {version}': 'รองรับตั้งแต่ {version}',
  'Planned for {version}': 'มีแผนรองรับใน {version}',
  '{version} is out, confirm support': '{version} ออกแล้ว รอยืนยัน',
  'Not planned|app support': 'ไม่อยู่ในแผน',
  'Not set|app support': 'ยังไม่ระบุ',

  // History words
  'First plan': 'แผนแรก',
  'Set to Supported': 'ตั้งเป็นรองรับแล้ว',
  'Set to Not planned': 'ตั้งเป็นไม่อยู่ในแผน',
  'Support confirmed': 'ยืนยันว่ารองรับแล้ว',
  'Moved earlier': 'เลื่อนให้เร็วขึ้น',
  'Moved later': 'เลื่อนออกไป',
  'Plan changed|app support': 'เปลี่ยนแผน',
  'Status corrected': 'แก้สถานะที่ผิด',
  'Cleared to Not set': 'ล้างเป็นยังไม่ระบุ',

  // History of a model and of the list of versions
  'App support|history': 'การรองรับในแอป',
  'Version {version}': 'เวอร์ชัน {version}',
  'Planned release of {name}: {before} to {after}': 'กำหนดออกของ {name}: {before} เป็น {after}',
  'Note of {name} changed': 'แก้หมายเหตุของ {name}',
  'Release date of {name} cleared': 'ล้างวันที่ออกของ {name}',
  '{name} marked as released on {date}': 'บันทึกว่า {name} ออกแล้วเมื่อ {date}',
  'Release date of {name}: {before} to {after}': 'วันที่ออกของ {name}: {before} เป็น {after}',

  // Tab "Status and app plan"
  'Status and app plan': 'สถานะและแผนแอป',
  'App support': 'รองรับในแอป',
  'Change plan': 'เปลี่ยนแผน',
  'Choose version': 'เลือกเวอร์ชัน',
  'Confirm support': 'ยืนยันว่ารองรับแล้ว',
  'Target date': 'กำหนดออก',
  'Release date': 'วันที่ออก',
  '{date}, today': '{date}, วันนี้',
  '{date}, in {days}': '{date}, อีก {days}',
  '{date}, {days} ago': '{date}, {days}ที่แล้ว',
  'Applies to': 'ใช้กับ',
  'The whole model': 'ทั้งรุ่น',
  'The whole model, 1 class': 'ทั้งรุ่น 1 คลาส',
  'The whole model, all {n} classes': 'ทั้งรุ่น ครบ {n} คลาส',
  'Confirm support for {code}?': 'ยืนยันว่ารองรับ {code} แล้วหรือไม่',
  'The app supports {code} since {version}.': 'แอปรองรับ {code} ตั้งแต่ {version}',
  '{name} changed this model on {date}.': '{name} แก้ไขรุ่นนี้เมื่อ {date}',
  'Nothing was saved|yet': 'ยังไม่ได้บันทึก',

  // Timeline and table of changes
  'Timeline by app version': 'เส้นเวลาตามเวอร์ชันของแอป',
  'The numbers match the table below.': 'ตัวเลขตรงกับตารางด้านล่าง',
  'Released {date}': 'ออกแล้ว {date}',
  'Target {date}': 'กำหนดออก {date}',
  'Not supported in the app yet': 'แอปยังไม่รองรับ',
  'Plan: supported from {version}': 'ตามแผน: รองรับตั้งแต่ {version}',
  'Supported from {version}': 'รองรับตั้งแต่ {version}',
  'Changes of the plan': 'การเปลี่ยนแปลงของแผน',
  'No.': 'ลำดับ',
  'Plan changed': 'การเปลี่ยนแผน',
  'to|app support': 'เป็น',

  // Change plan panel
  'Change the plan of {code}': 'เปลี่ยนแผนของ {code}',
  'This model missed {version}. The reason is kept in its history.':
    'รุ่นนี้ไม่ทัน {version} เหตุผลจะเก็บไว้ในประวัติ',
  'The reason is kept in its history.': 'เหตุผลจะเก็บไว้ในประวัติ',
  'Now|app plan': 'ตอนนี้',
  'New plan': 'แผนใหม่',
  'Choose…|app plan': 'เลือก…',
  'There is no app version to choose yet.': 'ยังไม่มีเวอร์ชันของแอปให้เลือก',
  'Move to {version}': 'เลื่อนไป {version}',
  'Plan for {version}': 'วางแผนใน {version}',
  'Set supported since {version}': 'ตั้งว่ารองรับตั้งแต่ {version}',
  'Clear to Not set': 'ล้างเป็นยังไม่ระบุ',
  'Same target date, {date}': 'กำหนดออกวันเดียวกัน {date}',
  '{days} later: {from} becomes {to}.': 'ช้ากว่าเดิม {days} จาก {from} เป็น {to}',
  '{days} earlier: {from} becomes {to}.': 'เร็วกว่าเดิม {days} จาก {from} เป็น {to}',
  'Could not save the app support': 'บันทึกการรองรับในแอปไม่ได้',
  'Earlier changes': 'การเปลี่ยนแผนที่ผ่านมา',
  'See all {n}': 'ดูทั้งหมด {n} รายการ',
  '{kind}, {from} to {to}': '{kind} จาก {from} เป็น {to}',
  '{kind}, {version}': '{kind} {version}',
  'Plan saved.|app support': 'บันทึกแผนแล้ว',
  '{codes}: already as you chose. Nothing of yours was saved.':
    '{codes}: เป็นตามที่เลือกอยู่แล้ว ระบบจึงไม่ได้บันทึกของคุณ',
  'Your choice is not offered any more. Choose again.':
    'ตัวเลือกที่เลือกไว้ไม่มีให้เลือกแล้ว ให้เลือกใหม่',

  // Release form
  'App version': 'เวอร์ชันของแอป',
  'None|app version': 'ไม่ระบุ',
  '{version} (retired)': '{version} (เลิกใช้แล้ว)',
  '{version} has this name.': '{version} มีชื่อตรงกับชื่อนี้',
  'Use {version}': 'ใช้ {version}',

  // Refusals
  'This version was retired meanwhile. Choose again.': 'เวอร์ชันนี้ถูกเลิกใช้ไปแล้ว ให้เลือกใหม่',
  'This version is released now, so nothing can be planned for it. Choose again.':
    'เวอร์ชันนี้ออกแล้ว จึงวางแผนในเวอร์ชันนี้ไม่ได้ ให้เลือกใหม่',
  'This version is not released, so no model is supported since it. Choose again.':
    'เวอร์ชันนี้ยังไม่ออก จึงตั้งว่ารองรับตั้งแต่เวอร์ชันนี้ไม่ได้ ให้เลือกใหม่',
  'This version does not exist any more. Choose again.': 'ไม่มีเวอร์ชันนี้แล้ว ให้เลือกใหม่',
  'This model was retired meanwhile. Restore it first.':
    'รุ่นนี้ถูกเลิกใช้ไปแล้ว ให้นำกลับมาใช้ก่อน',
  'This change needs a reason.': 'การเปลี่ยนนี้ต้องใส่เหตุผล',
};
