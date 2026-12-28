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
  'Plan: supported from {version}': 'ตามแผน: รองรับตั้งแต่ {version} เป็นต้นไป',
  'Supported from {version}': 'รองรับตั้งแต่ {version} เป็นต้นไป',
  'Not supported before {version}': 'ก่อน {version} แอปยังไม่รองรับ',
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
  'There is no other app version to choose yet.': 'ยังไม่มีเวอร์ชันอื่นของแอปให้เลือก',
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
  '{codes}: already as you chose. Nothing of yours was saved.':
    '{codes}: เป็นตามที่เลือกอยู่แล้ว ระบบจึงไม่ได้บันทึกของคุณ',
  'Your choice is not offered any more. Choose again.':
    'ตัวเลือกที่เลือกไว้ไม่มีให้เลือกแล้ว ให้เลือกใหม่',

  // Set app support of several models
  'Set app support': 'ตั้งการรองรับในแอป',
  'Set app support of {models}': 'ตั้งการรองรับในแอปของ {models}',
  'One new plan for all of them. The reason is kept in the history of each model.':
    'แผนใหม่แผนเดียวใช้กับทุกรุ่นที่เลือก เหตุผลจะเก็บไว้ในประวัติของแต่ละรุ่น',
  'At most {max} models can be saved at once.': 'บันทึกได้ครั้งละไม่เกิน {max} รุ่น',
  'A reason is needed, because this changes a plan or status that is set already.':
    'ต้องใส่เหตุผล เพราะเป็นการเปลี่ยนแผนหรือสถานะที่ตั้งไว้แล้ว',
  'What changes|app plan': 'สิ่งที่จะเปลี่ยน',
  'New|app plan': 'ใหม่',
  'No change|app support': 'ไม่เปลี่ยน',
  '1 model stays as it is': 'คงเดิม 1 รุ่น',
  '{models} stay as they are': 'คงเดิม {models}',
  'Save {changes}': 'บันทึก {changes}',
  'Plan of {models} saved.': 'บันทึกแผนของ {models}แล้ว',
  '{value} ({name}, {date})': '{value} ({name}, {date})',
  'Left out, because retired or deleted meanwhile: {codes}.':
    'นำออกจากรายการแล้ว เพราะถูกเลิกใช้หรือถูกลบไปแล้ว: {codes}',
  'Check the list, then save again.': 'ให้ตรวจรายการแล้วบันทึกอีกครั้ง',
  'None of the chosen models is in use any more.': 'รุ่นที่เลือกไว้ไม่มีรุ่นใดใช้อยู่แล้ว',
  'The list shows what is there now. Check it, then save again.':
    'รายการแสดงค่าล่าสุดแล้ว ให้ตรวจแล้วบันทึกอีกครั้ง',

  // App support plan, the board (pictures 4 and 4b)
  'App support plan': 'แผนรองรับในแอป',
  'Which AC models the app supports, and in which version the rest are planned.':
    'แอปรองรับรุ่นแอร์ใดแล้ว และรุ่นที่เหลือวางแผนไว้ในเวอร์ชันใด',
  // Summary strip of AC models
  'App support, models': 'รองรับในแอป (รุ่น)',
  'SW/EEPROM IDs, {classes}': 'SW/EEPROM ({classes})',
  'with all 4|ids': 'ครบ 4 เลข',
  'with some|ids': 'มีบางเลข',
  'with none|ids': 'ยังไม่มีเลข',

  // Places in the plan
  'Supported|app support': 'รองรับแล้ว',
  'Planned|app support': 'มีแผน',
  'From {version}|app support': 'ตั้งแต่ {version}',
  'From {from} to {to}|app support': 'ตั้งแต่ {from} ถึง {to}',
  'Since {version}': 'ตั้งแต่ {version}',
  'Released today, {date}': 'ออกแล้ววันนี้ {date}',
  'Nobody has decided yet': 'ยังไม่มีใครตัดสินใจ',
  'Show all {n}': 'แสดงทั้งหมด {n} รุ่น',
  'Show fewer|models': 'แสดงน้อยลง',
  'Select the models shown in {column}': 'เลือกรุ่นที่แสดงในคอลัมน์ {column}',
  'Change plan of {code}': 'เปลี่ยนแผนของ {code}',
  'Choose version for {code}': 'เลือกเวอร์ชันให้ {code}',
  'Confirm support of {code}': 'ยืนยันว่ารองรับแล้ว {code}',
  'Version is out': 'เวอร์ชันนี้ออกแล้ว',
  'Confirm that the app supports this model.': 'ยืนยันว่าแอปรองรับรุ่นนี้จริง',
  'Confirm that the app supports these {n} models.': 'ยืนยันว่าแอปรองรับ {n} รุ่นนี้จริง',
  '{done} of {total} are confirmed.': 'ยืนยันแล้ว {done} จาก {total} รุ่น',
  'Confirm all {n}': 'ยืนยันทั้ง {n} รุ่น',
  'Confirm all {n} for {version}': 'ยืนยันทั้ง {n} รุ่น ของ {version}',
  'Use a filter to show fewer.': 'ใช้ตัวกรองเพื่อแสดงให้น้อยลง',
  'The app supports these models since {version}:': 'แอปรองรับรุ่นเหล่านี้ตั้งแต่ {version}:',
  'Support of {models} confirmed.': 'ยืนยันแล้วว่าแอปรองรับ {models}',
  'One of these models was retired or deleted meanwhile.':
    'มีรุ่นที่ถูกเลิกใช้หรือถูกลบไปแล้วในรายการนี้',
  'Somebody changed this meanwhile. Look at it, then confirm again.':
    'มีคนแก้ไขรุ่นเหล่านี้ไปก่อน ให้ตรวจดูแล้วยืนยันอีกครั้ง',

  // App versions (picture 4c)
  'App versions': 'เวอร์ชันของแอป',
  'One list for all projects, apart from the releases of each project.':
    'รายการเดียวใช้ร่วมกันทุกโปรเจกต์ แยกจากรุ่นที่ปล่อยของแต่ละโปรเจกต์',
  'No app versions yet': 'ยังไม่มีเวอร์ชันของแอป',
  'Add the first one below.': 'เพิ่มเวอร์ชันแรกได้ที่ด้านล่าง',
  'A lead or manager adds the versions.': 'หัวหน้าทีมหรือผู้จัดการเป็นผู้เพิ่มเวอร์ชัน',
  'Planned release': 'กำหนดออก',
  'Released|column': 'ออกจริง',
  'Models planned': 'มีแผนรองรับ',
  'Supported since|column': 'รองรับตั้งแต่เวอร์ชันนี้',
  'Not yet|released': 'ยังไม่ออก',
  'Released on': 'วันที่ออกจริง',
  'Mark as released': 'บันทึกว่าออกแล้ว',
  'Mark {name} as released': 'บันทึกว่า {name} ออกแล้ว',
  'Add version': 'เพิ่มเวอร์ชัน',
  'e.g. 1.2.1': 'เช่น 1.2.1',
  '{days} later than {date}.': 'ช้ากว่ากำหนดเดิม ({date}) {days}',
  '{days} earlier than {date}.': 'เร็วกว่ากำหนดเดิม ({date}) {days}',
  'The new date moves all {n} models planned for {version}.':
    'วันใหม่มีผลกับทั้ง {n} รุ่นที่วางแผนไว้ใน {version}',
  'The new date moves the model planned for {version}.':
    'วันใหม่มีผลกับรุ่นที่วางแผนไว้ใน {version}',
  'Once a release date is filled in, this model waits for someone to confirm support. It does not become Supported by itself.':
    'เมื่อใส่วันที่ออกจริง รุ่นนี้จะรอให้ยืนยัน ระบบไม่เปลี่ยนเป็นรองรับแล้วให้เอง',
  'Once a release date is filled in, these models wait for someone to confirm support. None becomes Supported by itself.':
    'เมื่อใส่วันที่ออกจริง รุ่นเหล่านี้จะรอให้ยืนยัน ระบบไม่เปลี่ยนเป็นรองรับแล้วให้เอง',
  'Planned for it: {models}. This plan stays until somebody changes it.':
    'มีแผนรองรับในเวอร์ชันนี้ {models} แผนจะคงเดิมจนกว่าจะมีคนเปลี่ยน',
  'No model is planned for it.': 'ไม่มีรุ่นที่วางแผนไว้ในเวอร์ชันนี้',
  '{code} (retired)': '{code} (เลิกใช้แล้ว)',
  '{name} is already in the list.': '{name} มีอยู่ในรายการแล้ว',
  '{name} is in the list and retired. Restore it instead.':
    '{name} อยู่ในรายการที่เลิกใช้แล้ว ให้นำกลับมาใช้แทน',
  'The date cannot be cleared. These models are supported since this version: {models}.':
    'ล้างวันที่ไม่ได้ เพราะมีรุ่นที่รองรับตั้งแต่เวอร์ชันนี้: {models}',
  'This version was retired meanwhile. Restore it first; nothing was saved.':
    'เวอร์ชันนี้ถูกเลิกใช้ไปแล้ว ให้นำกลับมาใช้ก่อน ยังไม่ได้บันทึก',
  'This version was deleted meanwhile. Nothing was saved.':
    'เวอร์ชันนี้ถูกลบไปแล้ว ยังไม่ได้บันทึก',
  '{name} is used by {users}. Retire it instead.': '{name} ถูกใช้โดย {users} ให้เลิกใช้แทนการลบ',
  'Could not save the version': 'บันทึกเวอร์ชันไม่ได้',
  'Could not add the version': 'เพิ่มเวอร์ชันไม่ได้',
  'Use numbers with dots, for example 1.1.8': 'ใช้ตัวเลขคั่นด้วยจุด เช่น 1.1.8',
  'This is the name of a build. Type the app version, {n}':
    'นี่คือชื่อ Build ให้ใส่เวอร์ชันของแอป คือ {n}',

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
