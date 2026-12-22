/** Thai wording of the product catalog: AC models, classes, their history and the size list. */
export const TH_CATALOG: Readonly<Record<string, string>> = {
  // Menu and list
  Products: 'ผลิตภัณฑ์',
  'all projects': 'ทุกโปรเจกต์',
  'AC models': 'รุ่นแอร์',
  'One list for all projects.': 'รายการเดียวใช้ร่วมกันทุกโปรเจกต์',
  'One list for all projects. No AC models yet.':
    'รายการเดียวใช้ร่วมกันทุกโปรเจกต์ ยังไม่มีรุ่นแอร์',
  'Search models': 'ค้นหารุ่น',
  'Search model or note…': 'ค้นหารุ่นหรือหมายเหตุ…',
  'Model, markets': 'รุ่นและตลาด',
  'Ref.': 'อ้างอิง',
  Reference: 'เลขอ้างอิง',
  'Class {size}: {status}': 'คลาส {size}: {status}',
  'No classes yet': 'ยังไม่มีคลาส',
  'No AC models yet': 'ยังไม่มีรุ่นแอร์',
  'A lead or manager adds the models.': 'หัวหน้าทีมหรือผู้จัดการเป็นผู้เพิ่มรุ่น',
  'Add the first model. Every project can then use it.': 'เพิ่มรุ่นแรก แล้วทุกโปรเจกต์จะใช้ได้',
  'No models match': 'ไม่มีรุ่นที่ตรงกับตัวกรอง',
  '{shown} of {models}': 'แสดง {shown} จาก {models}',
  'Retired models': 'รุ่นที่เลิกใช้แล้ว',
  'Only retired models': 'เฉพาะรุ่นที่เลิกใช้แล้ว',
  Yes: 'ใช่',

  // Market status
  'New|market': 'รุ่นใหม่',
  'Current|market': 'ขายอยู่',
  'Discontinued|market': 'เลิกขาย',
  'Market status': 'สถานะในตลาด',
  'Same as the model': 'ตามสถานะของรุ่น',
  'Same as the model ({status})': 'ตามสถานะของรุ่น ({status})',
  'Set for this class only': 'กำหนดเฉพาะคลาสนี้',

  // Fields
  'Model code': 'รหัสรุ่น',
  'Class code': 'รหัสคลาส',
  Market: 'ตลาด',
  Markets: 'ตลาด',
  Gen: 'Gen',
  Class: 'คลาส',
  Classes: 'คลาส',
  'Class {size}': 'คลาส {size}',
  'Classes {sizes}': 'คลาส {sizes}',
  'Class (size)': 'คลาส (ขนาด)',
  'Classes (sizes)': 'คลาส (ขนาด)',
  'In use or retired': 'ใช้อยู่หรือเลิกใช้',
  '(optional)': '(ไม่บังคับ)',

  // Add and edit a model
  'Add model': 'เพิ่มรุ่น',
  'Edit {code}': 'แก้ไข {code}',
  'Edit details|model': 'แก้รายละเอียดรุ่น',
  'The reference number is given when you save.': 'ระบบให้เลขอ้างอิงเมื่อกดบันทึก',
  'All projects see the change.': 'ทุกโปรเจกต์จะเห็นการแก้ไขนี้',
  '** stands for the size.': '** คือตำแหน่งของขนาด',
  '** stands for the size. A new code also changes the codes of the classes.':
    '** คือตำแหน่งของขนาด ถ้าเปลี่ยนรหัสรุ่น รหัสของทุกคลาสจะเปลี่ยนตาม',
  'Choose a gen': 'เลือก Gen',
  'No gens yet': 'ยังไม่มี Gen',
  'Add market': 'เพิ่มตลาด',
  'New market': 'ตลาดใหม่',
  'Add gen': 'เพิ่ม Gen',
  'New gen': 'Gen ใหม่',
  'Add size': 'เพิ่มขนาด',
  'New size': 'ขนาดใหม่',
  'Cancel: {name}': 'ยกเลิก: {name}',
  'Creates {codes}.': 'จะได้ {codes}',
  'A new size is saved at once, for all models.': 'ขนาดใหม่จะบันทึกทันที และใช้ได้กับทุกรุ่น',
  '{code} added.': 'เพิ่ม {code} แล้ว',
  '{code} saved.': 'บันทึก {code} แล้ว',
  'Could not save the model': 'บันทึกรุ่นไม่สำเร็จ',
  'Could not load the classes': 'โหลดรายการคลาสไม่สำเร็จ',

  // Somebody else saved first
  'Somebody else changed this record': 'มีคนอื่นแก้ข้อมูลนี้ก่อน',
  '{name} saved a change on {date}. Your values are still here and are not saved yet.':
    '{name} บันทึกการแก้ไขเมื่อ {date} ค่าที่คุณกรอกยังอยู่และยังไม่ได้บันทึก',
  'Somebody saved a change. Your values are still here and are not saved yet.':
    'มีคนบันทึกการแก้ไข ค่าที่คุณกรอกยังอยู่และยังไม่ได้บันทึก',
  'Show the new value': 'ดูค่าใหม่',
  'Apply mine again': 'ใช้ค่าของฉันอีกครั้ง',
  'No value of this form changed.': 'ไม่มีค่าใดในฟอร์มนี้เปลี่ยน',

  // Page of a model
  'Model sections': 'ส่วนของหน้ารุ่น',
  'Status|model': 'สถานะ',
  'Last changed': 'แก้ไขล่าสุด',
  '{name}, {date}': '{name}, {date}',
  'Model not found': 'ไม่พบรุ่น',
  'This model does not exist or was deleted.': 'ไม่มีรุ่นนี้ หรือถูกลบไปแล้ว',
  'Back to AC models': 'กลับไปรุ่นแอร์',

  // Classes
  'Add class': 'เพิ่มคลาส',
  'Add a class to {code}': 'เพิ่มคลาสให้ {code}',
  'Choose a class': 'เลือกคลาส',
  'Gives the class code {code}.': 'จะได้รหัสคลาส {code}',
  'Already added: {sizes}.': 'มีอยู่แล้ว: {sizes}',
  'The class is not in the list…': 'ไม่มีคลาสนี้ในรายการ…',
  'Every class of the list is already added.': 'เพิ่มครบทุกคลาสในรายการแล้ว',
  'Add a class to the list': 'เพิ่มคลาสในรายการ',
  'The list is shared by all models in all projects.': 'รายการนี้ใช้ร่วมกันทุกรุ่นในทุกโปรเจกต์',
  'In the list now: {sizes}.': 'ในรายการตอนนี้: {sizes}',
  'The list is empty.': 'รายการยังว่าง',
  'Add and choose it': 'เพิ่มและเลือกใช้',
  'Change market status': 'เปลี่ยนสถานะในตลาด',
  'Market status of {code}': 'สถานะในตลาดของ {code}',
  'Could not save the class': 'บันทึกคลาสไม่สำเร็จ',
  'Add a class for each size of this model.': 'เพิ่มคลาสตามขนาดของรุ่นนี้',
  'A lead or manager adds the classes.': 'หัวหน้าทีมหรือผู้จัดการเป็นผู้เพิ่มคลาส',

  // Retire, restore, delete
  Retire: 'เลิกใช้',
  Restore: 'นำกลับมาใช้',
  'Retire {name}': 'เลิกใช้ {name}',
  'Restore {name}': 'นำ {name} กลับมาใช้',
  'Retire {name}?': 'เลิกใช้ {name}?',
  'It leaves the lists where people choose. Its data and history stay, and you can restore it later.':
    'จะไม่แสดงในรายการให้เลือก ข้อมูลและประวัติยังอยู่ และนำกลับมาใช้ภายหลังได้',
  '{name} is retired.': 'เลิกใช้ {name} แล้ว',
  '{name} is in use again.': 'นำ {name} กลับมาใช้แล้ว',
  'Could not retire {name}': 'เลิกใช้ {name} ไม่สำเร็จ',
  'Could not restore {name}': 'นำ {name} กลับมาใช้ไม่สำเร็จ',
  'Could not delete {name}': 'ลบ {name} ไม่สำเร็จ',
  'Its {classes} are deleted too. The history stays.':
    'คลาสของรุ่นนี้ ({classes}) จะถูกลบด้วย ประวัติยังอยู่',
  'The history stays.': 'ประวัติยังอยู่',
  'Used by {models}. Retire it instead.': 'มี {models} ใช้อยู่ ให้เลิกใช้แทนการลบ',
  model: 'รุ่น',
  class: 'คลาส',

  // Manage lists
  'Manage lists': 'จัดการรายการ',
  'All models in all projects use these lists.': 'ทุกรุ่นในทุกโปรเจกต์ใช้รายการเหล่านี้ร่วมกัน',
  'Enter a whole number, for example 25.': 'ใส่จำนวนเต็ม เช่น 25',
  'Recorded in': 'บันทึกไว้ใน',
  'No model': 'ยังไม่มีรุ่นใช้',
  'Used by {models}. It stays there with its history, but it leaves the pick lists. You can restore it later.':
    'มี {models} ใช้อยู่ รุ่นเหล่านั้นและประวัติยังอยู่ แต่จะไม่มีให้เลือกในรายการ นำกลับมาใช้ภายหลังได้',
  'No model uses it. It leaves the pick lists. You can restore it later.':
    'ยังไม่มีรุ่นใช้ จะไม่มีให้เลือกในรายการ นำกลับมาใช้ภายหลังได้',
  'History of this list': 'ประวัติของรายการนี้',

  // History
  'Date and person': 'วันที่และผู้แก้ไข',
  What: 'เรื่อง',
  'Added|history': 'เพิ่ม',
  Restored: 'นำกลับมาใช้แล้ว',
  'Deleted|history': 'ลบ',
  Changed: 'แก้ไข',
  'In use|catalog': 'ใช้อยู่',
  '{name} added': 'เพิ่ม{name}',
  '{name} retired': 'เลิกใช้{name}',
  '{name} restored': 'นำ{name} กลับมาใช้',
  '{name} deleted': 'ลบ{name}',
  '{name} changed': 'แก้ไข{name}',
  'Show {changes}': 'ดู {changes}',
  'Hide {changes}': 'ซ่อน {changes}',
  '{changes}, newest first': '{changes} ใหม่สุดก่อน',
  'No changes yet': 'ยังไม่มีการแก้ไข',

  // Messages of the forms
  '{code} is already in the catalog': 'มี {code} ในรายการรุ่นแล้ว',
  'Class {size} is already in the list': 'มีคลาส {size} ในรายการแล้ว',
  'Class {size} is in the list but retired. Restore it in Manage lists.':
    'มีคลาส {size} ในรายการแต่เลิกใช้แล้ว นำกลับมาใช้ได้ที่จัดการรายการ',
  '{name} is already in the list': 'มี {name} ในรายการแล้ว',
  'A class you chose was retired meanwhile. Choose another one.':
    'คลาสที่เลือกเพิ่งถูกเลิกใช้ เลือกคลาสอื่น',
  'Use letters, digits, - and /, with ** once in the place of the size':
    'ใช้ตัวอักษรอังกฤษ ตัวเลข - และ / โดยมี ** หนึ่งครั้งตรงตำแหน่งของขนาด',
  'Use 2 to 10 letters or digits': 'ใช้ตัวอักษรอังกฤษหรือตัวเลข 2 ถึง 10 ตัว',
  'Choose at least one market': 'เลือกอย่างน้อยหนึ่งตลาด',
  'A market is listed twice': 'มีตลาดซ้ำกัน',
  'A class is chosen twice': 'เลือกคลาสซ้ำกัน',
};
