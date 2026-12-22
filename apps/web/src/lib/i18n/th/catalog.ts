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
  'IDs missing': 'ยังขาดเลข',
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
  '{name} has recorded SW/EEPROM sets. Retire it instead.':
    '{name} มีชุด SW/EEPROM ที่บันทึกไว้ ให้เลิกใช้แทนการลบ',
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

  // Declared spec: values and control paths
  'Read/Write': 'อ่านและสั่งได้',
  'Read only': 'อ่านได้อย่างเดียว',
  'Not supported': 'ไม่รองรับ',
  'Spec not known': 'ยังไม่ทราบตามสเปค',
  'R/W|spec': 'สั่งได้',
  'Read|spec': 'อ่าน',
  'None|spec': 'ไม่มี',
  'Blank|spec': 'ไม่ทราบ',
  Spec: 'สเปค',
  'Spec, via app': 'สเปคผ่านแอป',
  'Spec, via remote': 'สเปคผ่านรีโมต',
  'Via app': 'ผ่านแอป',
  'Via remote': 'ผ่านรีโมต',
  '{name} via app': '{name} ผ่านแอป',
  '{name} via remote': '{name} ผ่านรีโมต',
  'Spec via app': 'สเปคผ่านแอป',
  'Spec via remote': 'สเปคผ่านรีโมต',
  'Unit functions via app': 'ฟังก์ชันของเครื่องผ่านแอป',
  'Unit functions via remote': 'ฟังก์ชันของเครื่องผ่านรีโมต',

  // Tab "Functions" of a model
  Functions: 'ฟังก์ชัน',
  Function: 'ฟังก์ชัน',
  'Search functions': 'ค้นหาฟังก์ชัน',
  'Search function…': 'ค้นหาฟังก์ชัน…',
  'The spec is for all classes of the model.': 'สเปคใช้กับทุกคลาสของรุ่น',
  'Edit spec': 'แก้ไขสเปค',
  'No functions yet': 'ยังไม่มีฟังก์ชัน',
  'Add the functions in Manage lists on AC models.':
    'เพิ่มฟังก์ชันได้ที่จัดการรายการในหน้ารุ่นแอร์',
  'A lead or manager adds the functions.': 'หัวหน้าทีมหรือผู้จัดการเป็นผู้เพิ่มฟังก์ชัน',
  'No functions match': 'ไม่พบฟังก์ชันที่ตรง',
  '{shown} of {functions}': '{shown} จาก {functions}',
  'Not saved': 'ยังไม่บันทึก',
  'No changes to save': 'ยังไม่มีการเปลี่ยนแปลงให้บันทึก',
  '{changes} not saved': '{changes} ยังไม่บันทึก',
  'Could not save the spec': 'บันทึกสเปคไม่สำเร็จ',
  'Spec of {code} saved.': 'บันทึกสเปคของ {code} แล้ว',
  'Leave this page?': 'ออกจากหน้านี้?',
  'Your changes are not saved. This browser keeps them until you save or cancel them.':
    'ยังไม่ได้บันทึกการแก้ไข เบราว์เซอร์นี้เก็บไว้ให้จนกว่าจะบันทึกหรือยกเลิก',
  'Leave page': 'ออกจากหน้านี้',
  'Stay on page': 'อยู่หน้านี้ต่อ',

  // Function support
  'Function support': 'การรองรับฟังก์ชัน',
  'Find a model': 'ค้นหารุ่น',
  'Find a model…': 'ค้นหารุ่น…',
  'Find a function': 'ค้นหาฟังก์ชัน',
  'Find a function…': 'ค้นหาฟังก์ชัน…',
  'Function group': 'กลุ่มฟังก์ชัน',
  'Control path': 'ช่องทางสั่งงาน',
  'Where it was found': 'พบที่',
  'Each value is about all classes of the model, not only the classes that match.':
    'ค่าในตารางใช้กับทุกคลาสของรุ่น ไม่ใช่เฉพาะคลาสที่ตรง',
  '{n} of {classes}': '{n} จาก {classes}',
  '{shown} of {models} are sold in {markets}.': '{shown} จาก {models} ขายใน {markets}',
  'or|markets': 'หรือ',
  '{classes} in {models} use {id}.': 'มี {classes} ใน {models} ที่ใช้ {id}',
  '1 class in {models} uses {id}.': 'มี 1 คลาส ใน {models} ที่ใช้ {id}',
  '{model}, {cell}: {value}': '{model}, {cell}: {value}',
  'Open on the {code} page': 'เปิดในหน้ารุ่น {code}',

  // Manage lists: functions
  'All models in all projects use these lists. The order here is the order in every table.':
    'ทุกรุ่นในทุกโปรเจกต์ใช้รายการเหล่านี้ร่วมกัน ลำดับตรงนี้คือลำดับในทุกตาราง',
  'English name': 'ชื่ออังกฤษ',
  'Thai name': 'ชื่อไทย',
  'No Thai name': 'ยังไม่มีชื่อไทย',
  'Spec in': 'มีสเปคใน',
  Order: 'ลำดับ',
  Group: 'กลุ่ม',
  Retired: 'เลิกใช้แล้ว',
  'Edit {name}': 'แก้ไข {name}',
  'Move {name} up': 'เลื่อน {name} ขึ้น',
  'Move {name} down': 'เลื่อน {name} ลง',
  'Could not move {name}': 'เลื่อน {name} ไม่สำเร็จ',
  'Merge into {name}': 'รวมเข้ากับ {name}',
  'Merge…': 'รวม…',
  Merge: 'รวม',
  'It has a spec in {models}. The values and history stay, but the function leaves the pages and pick lists. You can restore it later.':
    'มีค่าสเปคใน {models} ค่าและประวัติยังอยู่ แต่ฟังก์ชันจะไม่แสดงในหน้าต่างๆ และรายการให้เลือก นำกลับมาใช้ภายหลังได้',
  'No model has a spec for it. It leaves the pages and pick lists. You can restore it later.':
    'ยังไม่มีรุ่นใดมีสเปคของฟังก์ชันนี้ จะไม่แสดงในหน้าต่างๆ และรายการให้เลือก นำกลับมาใช้ภายหลังได้',
  'Something still uses {name}. Retire it instead.': 'ยังมีการใช้ {name} อยู่ ให้เลิกใช้แทนการลบ',
  '“{name}” is retired in {group}. Restore it instead.':
    '“{name}” ในกลุ่ม {group} เลิกใช้ไปแล้ว ให้นำกลับมาใช้แทนการเพิ่มใหม่',
  '{group} already has “{name}”': 'กลุ่ม {group} มี “{name}” อยู่แล้ว',
  'Could not save the function': 'บันทึกฟังก์ชันไม่สำเร็จ',
  'Add a function': 'เพิ่มฟังก์ชัน',
  Choose: 'เลือก',
  'New group…': 'กลุ่มใหม่…',
  'New group name': 'ชื่อกลุ่มใหม่',
  'Could not add the function': 'เพิ่มฟังก์ชันไม่สำเร็จ',
  'Merge a duplicate into {name}.': 'รวมรายการที่ซ้ำเข้ากับ {name}',
  'Spec values of the duplicate move here. Where both have a value that differs, you choose. The duplicate is then removed.':
    'ค่าสเปคของรายการที่ซ้ำจะย้ายมาที่นี่ ถ้าทั้งสองมีค่าไม่ตรงกัน ให้คุณเลือก จากนั้นรายการที่ซ้ำจะถูกลบ',
  'Duplicate function': 'ฟังก์ชันที่ซ้ำ',
  'Choose the function that goes away': 'เลือกฟังก์ชันที่จะถูกรวม',
  'Next: check values': 'ถัดไป: ตรวจค่า',
  'Merge {from} into {name}': 'รวม {from} เข้ากับ {name}',
  'Moved without a question: {values}.': 'ย้ายได้เลยโดยไม่ต้องเลือก: {values}',
  'No value differs.': 'ไม่มีค่าที่ต่างกัน',
  'Choose the value to keep where the two differ.': 'เลือกค่าที่จะเก็บในช่องที่ต่างกัน',
  '{value} (from {name})': '{value} (จาก {name})',
  '{from} merged into {name}.': 'รวม {from} เข้ากับ {name} แล้ว',
  'Could not merge': 'รวมไม่สำเร็จ',

  // History of functions and specs
  '{cell}: {before} to {after}': '{cell}: {before} เป็น {after}',
  '“{from}” merged into “{to}”': 'รวม “{from}” เข้ากับ “{to}”',
  '{old} renamed to {name}': 'เปลี่ยนชื่อ {old} เป็น {name}',
  'Thai name of {name} changed': 'แก้ชื่อภาษาไทยของ {name}',
  '{name} moved': 'ย้ายลำดับ {name}',
  '{name}|function': 'ฟังก์ชัน {name}',
  'Show fewer': 'แสดงน้อยลง',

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
  '{name} merged': 'รวม{name}',
  Merged: 'รวมแล้ว',
  '{name} changed': 'แก้ไข{name}',
  'Show {changes}': 'ดู {changes}',
  'Hide {changes}': 'ซ่อน {changes}',
  '{changes}, newest first': '{changes} ใหม่สุดก่อน',
  'No changes yet': 'ยังไม่มีการแก้ไข',

  'SW/EEPROM set recorded': 'บันทึกชุด SW/EEPROM',
  'ID corrected': 'แก้เลขที่ผิด',
  'Start date corrected': 'แก้วันเริ่ม',
  'Reason in each change': 'เหตุผลอยู่ในแต่ละรายการ',

  // SW/EEPROM IDs: names, list and filter
  'SW/EEPROM': 'SW/EEPROM',
  'SW indoor': 'SW คอยล์เย็น',
  'SW outdoor': 'SW คอยล์ร้อน',
  'EEPROM indoor': 'EEPROM คอยล์เย็น',
  'EEPROM outdoor': 'EEPROM คอยล์ร้อน',
  Indoor: 'คอยล์เย็น',
  Outdoor: 'คอยล์ร้อน',
  'Not recorded|catalog': 'ยังไม่มีข้อมูล',
  'Classes with IDs': 'คลาสที่มีเลขแล้ว',
  '{n} of {total}|ids': '{n} จาก {total}',
  'with all 4 IDs': 'มีครบ 4 เลข',
  'Key|legend': 'ความหมายของสัญลักษณ์',
  'all 4 IDs recorded': 'มีครบ 4 เลข',
  'found by the ID filter': 'พบจากตัวกรองเลข',
  'Show matches': 'แสดงรุ่นที่ตรง',
  'Part of an SW or EEPROM ID, indoor or outdoor. Looks at the sets in use now.':
    'ใส่บางส่วนของเลข SW หรือ EEPROM ของคอยล์เย็นหรือคอยล์ร้อน ค้นจากชุดที่ใช้อยู่ตอนนี้',
  '1 class has no IDs recorded, so this filter cannot find it.':
    'มี 1 คลาสที่ยังไม่มีข้อมูลเลข ตัวกรองนี้จึงหาไม่พบ',
  '{n} classes have no IDs recorded, so this filter cannot find them.':
    'มี {n} คลาสที่ยังไม่มีข้อมูลเลข ตัวกรองนี้จึงหาไม่พบ',

  // Tab "Classes and SW/EEPROM"
  'Classes and SW/EEPROM': 'คลาสและ SW/EEPROM',
  'SW ID': 'SW ID',
  'EEPROM ID': 'EEPROM ID',
  'Used, label': 'ช่วงที่ใช้และป้าย',
  'Typed by {name}': '{name} กรอก',
  'now|period': 'ปัจจุบัน',
  'Start not known': 'ไม่ทราบวันเริ่ม',
  'Previous set': 'ชุดก่อนหน้า',
  'No previous sets.': 'ไม่มีชุดก่อนหน้า',
  'changed in the next set': 'เปลี่ยนในชุดถัดไป',
  '{n} of {total} classes have all 4 IDs': 'มีครบ 4 เลขแล้ว {n} จาก {total} คลาส',
  'History of this class': 'ประวัติของคลาสนี้',

  // Record IDs and add a new set
  'Record IDs': 'บันทึกเลข',
  'Record IDs: {code}': 'บันทึกเลข: {code}',
  'Add new set': 'เพิ่มชุดใหม่',
  'Add new set: {code}': 'เพิ่มชุดใหม่: {code}',
  'For a unit that now has other IDs.': 'ใช้เมื่อเครื่องมีเลขต่างจากเดิม',
  'Type the IDs as read from the unit. Leave an ID empty when it is not known.':
    'กรอกเลขตามที่อ่านได้จากเครื่อง เลขไหนไม่ทราบให้เว้นว่าง',
  'Recorded now': 'ที่บันทึกไว้ตอนนี้',
  'New set': 'ชุดใหม่',
  'IDs of the unit': 'เลขของเครื่อง',
  'The label can be changed only later, with Change to Final.':
    'หลังบันทึกแล้ว เปลี่ยนป้ายได้ภายหลังด้วยการเปลี่ยนเป็น Final เท่านั้น',
  'The first day the class used this set.': 'วันแรกที่คลาสนี้ใช้ชุดนี้',
  'The current set ends on this day and becomes the previous set.':
    'ชุดปัจจุบันจะสิ้นสุดในวันนี้และเป็นชุดก่อนหน้า',
  'The current set started on the same day, so the new set replaces it.':
    'ชุดปัจจุบันเริ่มวันเดียวกัน ชุดใหม่จึงแทนที่ชุดปัจจุบัน',
  'Could not save the set': 'บันทึกชุดไม่สำเร็จ',

  // Correct an ID
  'Correct an ID': 'แก้เลขที่ผิด',
  'Correct an ID: {code}': 'แก้เลขที่ผิด: {code}',
  'Correct an ID: {code}, {period}': 'แก้เลขที่ผิด: {code}, {period}',
  'The record is corrected. The old ID stays in History.':
    'แก้เลขที่บันทึกไว้ เลขเดิมยังอยู่ในประวัติ',
  'When the unit has new IDs, use Add new set instead.':
    'ถ้าเครื่องเปลี่ยนไปใช้เลขใหม่ ให้ใช้เพิ่มชุดใหม่แทน',
  'The right IDs': 'เลขที่ถูกต้อง',
  '{places} is different from the record.': '{places} ต่างจากที่บันทึกไว้',
  '{places} are different from the record.': '{places} ต่างจากที่บันทึกไว้',
  '{code} used this set in {n} periods. The IDs are corrected in all of them.':
    '{code} ใช้ชุดนี้ {n} ช่วง เลขจะถูกแก้ทุกช่วง',
  'Start date of this period': 'วันเริ่มของช่วงนี้',
  'The set before it then ends on this day.': 'ชุดก่อนหน้าจะสิ้นสุดในวันนี้',
  'Other classes have the same record': 'คลาสอื่นที่ใช้ข้อมูลเดียวกัน',
  'Tick a class only when its IDs were recorded wrong too. The others keep the record. The start date changes only for {code}.':
    'เลือกเฉพาะคลาสที่บันทึกเลขผิดเหมือนกัน คลาสที่ไม่เลือกจะคงข้อมูลเดิม วันเริ่มเปลี่ยนเฉพาะ {code}',
  'this class': 'คลาสนี้',
  'used it earlier': 'เคยใช้ก่อนหน้านี้',
  'Could not load the classes that use this set': 'โหลดรายการคลาสที่ใช้ชุดนี้ไม่สำเร็จ',
  'Save correction': 'บันทึกการแก้ไข',
  'Could not save the correction': 'บันทึกการแก้ไขไม่สำเร็จ',

  // Refused sets
  'These four IDs have the label {label}': 'เลขทั้งสี่นี้มีป้าย {label}',
  'Used by {codes}.': 'ใช้อยู่ใน {codes}',
  'Used by {codes} and {n} more.': 'ใช้อยู่ใน {codes} และอีก {n} คลาส',
  'The same four IDs always have one label, so {label} is used here now. Nothing is saved yet. Press the button again if this is right.':
    'เลขสี่เลขที่เหมือนกันมีป้ายได้เพียงแบบเดียว จึงเปลี่ยนเป็น {label} ให้แล้ว ยังไม่ได้บันทึก ถ้าถูกต้องให้กดปุ่มอีกครั้ง',
  'This date overlaps another period of the class.': 'วันที่นี้ซ้อนกับช่วงอื่นของคลาส',
  'This date overlaps another period of the class. Choose a day from {from} to {to}.':
    'วันที่นี้ซ้อนกับช่วงอื่นของคลาส เลือกวันตั้งแต่ {from} ถึง {to}',
  'This date overlaps another period of the class. Choose {to} or an earlier day.':
    'วันที่นี้ซ้อนกับช่วงอื่นของคลาส เลือกวันที่ {to} หรือก่อนหน้านั้น',
  'The class was retired meanwhile. Restore it first.':
    'คลาสหรือรุ่นนี้เพิ่งถูกเลิกใช้ ให้นำกลับมาใช้ก่อน',
  'Check the other classes again': 'ตรวจคลาสอื่นอีกครั้ง',
  'Only {code} is corrected now': 'ตอนนี้จะแก้เฉพาะ {code}',
  'The other classes you ticked do not have this record any more. Nothing is saved yet.':
    'คลาสอื่นที่คุณติ๊กไว้ไม่ได้ใช้เลขชุดนี้แล้ว ยังไม่มีอะไรถูกบันทึก',
  'The classes that share this record changed, so some of your ticks were removed. Nothing is saved yet.':
    'คลาสที่ใช้ข้อมูลเดียวกันเปลี่ยนไปแล้ว บางคลาสที่เลือกไว้จึงถูกยกเลิก ยังไม่ได้บันทึก',
  'The period you were correcting is no longer there. Nothing was saved. Close this and look at the class again.':
    'ช่วงที่กำลังแก้ไม่มีแล้ว ยังไม่ได้บันทึก ปิดหน้าต่างนี้แล้วดูข้อมูลคลาสอีกครั้ง',

  // Messages of the forms
  'Choose the start date': 'เลือกวันเริ่ม',
  'Choose the start date, or tick “Start not known”': 'เลือกวันเริ่ม หรือเลือก “ไม่ทราบวันเริ่ม”',
  'The class uses these four IDs already': 'คลาสนี้ใช้เลขทั้งสี่นี้อยู่แล้ว',
  'Change an ID or the start date first': 'แก้เลขหรือวันเริ่มก่อน',
  'Use letters, digits, spaces and - _ . /':
    'ใช้ตัวอักษรอังกฤษ ตัวเลข เว้นวรรค และ - _ . / เท่านั้น',
  'Leave it empty when the ID is not known': 'ถ้าไม่ทราบเลขให้เว้นว่าง',
  'Type at least one ID': 'กรอกอย่างน้อยหนึ่งเลข',
  'The date is too long ago': 'วันที่ย้อนหลังนานเกินไป',
  'The date cannot be in the future': 'เลือกวันในอนาคตไม่ได้',
  'Choose at least one class': 'เลือกอย่างน้อยหนึ่งคลาส',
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
  'Use a link that starts with http:// or https://': 'ใช้ลิงก์ที่ขึ้นต้นด้วย http:// หรือ https://',
  'Choose at least one market': 'เลือกอย่างน้อยหนึ่งตลาด',
  'A market is listed twice': 'มีตลาดซ้ำกัน',
  'A class is chosen twice': 'เลือกคลาสซ้ำกัน',
};
