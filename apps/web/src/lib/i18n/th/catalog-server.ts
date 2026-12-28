/** Thai wording of the server features: values, the tab, the edit panel, the list and the history. */
export const TH_CATALOG_SERVER: Readonly<Record<string, string>> = {
  // Values (`server-texts.ts`)
  'On|server': 'เปิด',
  'Off|server': 'ปิด',
  'On in {version}|server': 'เปิดใน {version}',
  'On, {start}|server': 'เปิด {start}',
  'From {version}|server': 'เปิดตั้งแต่ {version}',
  'From {first}, some {second}|classes': 'เปิดตั้งแต่ {first} บางคลาส {second}',
  'From {first}, some {second}|markets': 'เปิดตั้งแต่ {first} บางตลาด {second}',
  'From {first} to {last}|server': 'เริ่มเปิดระหว่าง {first} ถึง {last}',
  'Will be on {start}|server': 'จะเปิด{start}',
  'from {version}|server': 'ตั้งแต่ {version}',
  'from {first}, some {second}|classes': 'ตั้งแต่ {first} บางคลาส {second}',
  'from {first}, some {second}|markets': 'ตั้งแต่ {first} บางตลาด {second}',
  'from {first} to {last}|server': 'ตั้งแต่ {first} ถึง {last}',
  'some from {version}|classes': 'บางคลาสตั้งแต่ {version}',
  'some from {version}|markets': 'บางตลาดตั้งแต่ {version}',
  'in {version}|server': 'ใน {version}',
  'in {first}, some {second}|classes': 'ใน {first} บางคลาส {second}',
  'in {first}, some {second}|markets': 'ใน {first} บางตลาด {second}',
  'in {first} to {last}|server': 'ใน {first} ถึง {last}',
  '{n} of {total} classes|server': 'บางคลาส {n} จาก {total}',
  '{markets} only|server': 'เฉพาะ {markets}',
  'Some markets|server': 'บางตลาด',
  '{state} {start}|server': '{state} {start}',
  '{state}, {start}|server': '{state} {start}',
  ', |server': ' ',
  'Off, on {start}|server': 'ปิด จะเปิด{start}',
  'Off, on {start} for {n} of {total} classes|server': 'ปิด จะเปิด{start} {n} จาก {total} คลาส',
  'Off, on {start} in {markets}|server': 'ปิด จะเปิด{start} ใน {markets}',
  'Off for {n} of {total} classes|server': 'ปิด {n} จาก {total} คลาส',
  'Off in {markets}|server': 'ปิดใน {markets}',
  'on {start}|server': 'จะเปิด{start}',
  'on {start} for {n} of {total} classes|server': 'จะเปิด{start} {n} จาก {total} คลาส',
  'on {start} in {markets}|server': 'จะเปิด{start} ใน {markets}',
  'on for {n} of {total} classes|server': 'เปิด {n} จาก {total} คลาส',
  '{classes} Off|server': 'ปิด {classes}',
  '{classes} not recorded|server': 'ยังไม่มีข้อมูล {classes}',
  '{classes} on {start}|server': 'จะเปิด{start} {classes}',
  '{market}: {value}|server': '{market}: {value}',
  '{version} is not released yet|server': '{version} ยังไม่ออก',

  // Tab "Server features"
  'Server features': 'ฟีเจอร์ฝั่งเซิร์ฟเวอร์',
  'You can edit server features, and your changes need no approval. Everything else in Products is read only for you.':
    'คุณแก้ฟีเจอร์ฝั่งเซิร์ฟเวอร์ได้โดยไม่ต้องรออนุมัติ ส่วนอื่นในเมนูผลิตภัณฑ์ดูได้อย่างเดียว',
  'See all models': 'ดูทุกรุ่น',
  'The app is now {now}. {version} is planned for {date}.':
    'แอปตอนนี้คือ {now} ส่วน {version} กำหนดออก {date}',
  'The app is now {now}.': 'แอปตอนนี้คือ {now}',
  '{version} is planned for {date}.': '{version} กำหนดออก {date}',
  'Show values for': 'แสดงค่าของ',
  'All markets': 'ทุกตลาด',
  'Feature|server': 'ฟีเจอร์',
  'Whole model': 'ทั้งรุ่น',
  'Value of each class': 'ค่าของแต่ละคลาส',
  'all classes': 'ทุกคลาส',
  'Manage features': 'จัดการรายการฟีเจอร์',
  'No server features in use': 'ยังไม่มีฟีเจอร์ฝั่งเซิร์ฟเวอร์ที่ใช้งาน',
  'Add a feature to the list, or restore one.': 'เพิ่มฟีเจอร์ในรายการ หรือนำฟีเจอร์เดิมกลับมาใช้',
  'The server team, a lead or a manager adds the features.':
    'ทีม Server หัวหน้าทีม หรือผู้จัดการเป็นคนเพิ่มฟีเจอร์',
  'Add a class first. Values are entered for each class.':
    'เพิ่มคลาสก่อน เพราะต้องกรอกค่าแยกตามคลาส',
  'Last change: {features} (class {sizes}), {name}, {date}':
    'แก้ไขล่าสุด: {features} (คลาส {sizes}) โดย {name} เมื่อ {date}',
  'Last change: {features} (classes {sizes}), {name}, {date}':
    'แก้ไขล่าสุด: {features} (คลาส {sizes}) โดย {name} เมื่อ {date}',
  'See the change': 'ดูการแก้ไข',
  'See all {n} changes': 'ดูทั้งหมด {n} รายการ',

  // Manage lists
  'Edit names': 'แก้ชื่อ',
  'Edit names of {name}': 'แก้ชื่อของ {name}',
  'Recorded in retired models only': 'บันทึกไว้เฉพาะในรุ่นที่เลิกใช้แล้ว',
  'Add feature': 'เพิ่มฟีเจอร์',
  'Add a server feature': 'เพิ่มฟีเจอร์ฝั่งเซิร์ฟเวอร์',
  'Could not add the server feature': 'เพิ่มฟีเจอร์ไม่สำเร็จ',
  'Could not save the server feature': 'บันทึกฟีเจอร์ไม่สำเร็จ',
  '“{name}” is in the list and retired. Restore it instead.':
    '“{name}” มีในรายการแล้วแต่เลิกใช้อยู่ ให้นำกลับมาใช้แทน',
  '“{name}” is already in the list.': '“{name}” มีในรายการแล้ว',
  '{n} models have a value for it.': 'มี {n} รุ่นที่บันทึกค่าไว้',
  '1 model has a value for it.': 'มี 1 รุ่นที่บันทึกค่าไว้',
  'No model in use has a value for it.': 'ไม่มีรุ่นที่ใช้งานอยู่บันทึกค่าไว้',
  'Its values and history stay, but the feature leaves the pages and pick lists. You can restore it later.':
    'ค่าและประวัติยังอยู่ แต่ฟีเจอร์นี้จะไม่แสดงในหน้าต่าง ๆ และในรายการให้เลือก นำกลับมาใช้ภายหลังได้',
  'Their values and history stay, but the feature leaves the pages and pick lists. You can restore it later.':
    'ค่าและประวัติยังอยู่ แต่ฟีเจอร์นี้จะไม่แสดงในหน้าต่าง ๆ และในรายการให้เลือก นำกลับมาใช้ภายหลังได้',
  'server feature': 'ฟีเจอร์',

  // History
  'App support': 'รองรับในแอป',
  '{name}|feature': 'ฟีเจอร์ {name}',
  'On from {version}|server': 'เปิดตั้งแต่ {version}',
  'On in every version|server': 'เปิดทุกเวอร์ชัน',
  '{classes}, only {market}|server': '{classes} เฉพาะ {market}',

  // App versions
  'Server features start': 'ฟีเจอร์เซิร์ฟเวอร์เริ่มเปิด',
  'Server features start in it in {models}. These values stay.':
    'มี {models} ที่ฟีเจอร์ฝั่งเซิร์ฟเวอร์เริ่มเปิดในเวอร์ชันนี้ ค่าเหล่านี้ยังอยู่',

  // Edit panel
  'Off means somebody switched it off. Not recorded means nobody has entered a value.':
    '“ปิด” คือมีคนกำหนดว่าปิด ส่วน “ยังไม่มีข้อมูล” คือยังไม่มีใครกรอกค่า',
  'Start version, all markets ({markets})': 'เวอร์ชันที่เริ่มเปิด ใช้กับทุกตลาด ({markets})',
  'Start version': 'เวอร์ชันที่เริ่มเปิด',
  'Set all {n} classes': 'ตั้งค่าทั้ง {n} คลาส',
  'all {n} classes|server': 'ทั้ง {n} คลาส',
  'Apply|server': 'ใส่ค่านี้',
  'Fills in every class for all markets. Values for one market stay, and nothing is saved yet.':
    'ใส่ค่าสำหรับทุกตลาดให้ทุกคลาส ค่าเฉพาะตลาดยังอยู่เหมือนเดิม และยังไม่บันทึก',
  'Value of {name}': 'ค่าของ {name}',
  'Start version of {name}': 'เวอร์ชันที่เริ่มเปิดของ {name}',
  'From:|server': 'ตั้งแต่:',
  'Choose a version|server': 'เลือกเวอร์ชัน',
  'Every version': 'ทุกเวอร์ชัน',
  '{version} (retired)': '{version} (เลิกใช้แล้ว)',
  'Not saved yet|server': 'ยังไม่ได้กดบันทึก',
  'Set for one market': 'ตั้งค่าเฉพาะบางตลาด',
  'Set {code} for one market': 'ตั้งค่า {code} เฉพาะบางตลาด',
  '{code}, {market} only|server': '{code} เฉพาะ {market}',
  '{market}, not a market of this model': '{market} ไม่ใช่ตลาดของรุ่นนี้',
  'Removed when you save.': 'จะถูกลบเมื่อบันทึก',
  'Removed when you save. The value for all markets counts then.':
    'จะถูกลบเมื่อบันทึก แล้วจะใช้ค่าของทุกตลาดแทน',
  'Remove {market} value': 'ลบค่าเฉพาะ {market}',
  'Remove the {market} value of {code}': 'ลบค่าเฉพาะ {market} ของ {code}',
  'Keep {market} value': 'เก็บค่าเฉพาะ {market} ไว้',
  'Keep the {market} value of {code}': 'เก็บค่าเฉพาะ {market} ของ {code} ไว้',
  'Is a version missing? Add it to the list.': 'ไม่มีเวอร์ชันที่ต้องการ? เพิ่มได้ในรายการ',
  'Is a version missing? A lead, a manager or an administrator adds it under App versions.':
    'ไม่มีเวอร์ชันที่ต้องการ? หัวหน้าทีม ผู้จัดการ หรือผู้ดูแลระบบเพิ่มได้ใน “เวอร์ชันของแอป”',
  'What will change when you save': 'เมื่อบันทึกแล้วจะเปลี่ยนดังนี้',
  'changes to|server': 'เปลี่ยนเป็น',
  '{code}: {value} in {market}.|server': '{code}: {value}ใน {market}',
  '{code} in {market}: {value}.|server': '{code} ใน {market}: {value}',
  '1 unsaved change|server': 'แก้ไว้ 1 รายการ ยังไม่ได้กดบันทึก',
  '{n} unsaved changes|server': 'แก้ไว้ {n} รายการ ยังไม่ได้กดบันทึก',
  'Choose On or Off, and a start version for On, before you save.':
    'เลือกเปิดหรือปิดก่อนบันทึก ถ้าเปิดให้เลือกเวอร์ชันที่เริ่มเปิดด้วย',
  Discard: 'ละทิ้ง',
  'Your changes are not saved. This browser keeps them until you save or discard them.':
    'ยังไม่ได้บันทึกสิ่งที่แก้ เบราว์เซอร์นี้จะเก็บไว้ให้จนกว่าคุณจะบันทึกหรือละทิ้ง',
  '{feature} of {code} saved.': 'บันทึก {feature} ของ {code} แล้ว',
  'Your unsaved changes are back. They were kept in this browser.':
    'นำสิ่งที่แก้ไว้แต่ยังไม่ได้บันทึกกลับมาแล้ว เบราว์เซอร์นี้เก็บไว้ให้',
  'Could not save the server features': 'บันทึกฟีเจอร์ฝั่งเซิร์ฟเวอร์ไม่สำเร็จ',
  'Retired or deleted meanwhile, so your change is left out: {names}.':
    'คลาสนี้ถูกเลิกใช้หรือลบไปแล้วระหว่างนี้ จึงไม่รวมค่าที่คุณแก้: {names}',
  'The model no longer has this market, so your change is left out: {names}.':
    'รุ่นนี้ไม่มีตลาดนี้แล้ว จึงไม่รวมค่าที่คุณแก้: {names}',
  'Version {version} was retired or deleted meanwhile. Choose another one for: {names}.':
    'เวอร์ชัน {version} ถูกเลิกใช้หรือลบไปแล้วระหว่างนี้ เลือกเวอร์ชันใหม่ให้: {names}',
  '{name} is now: {value} ({person}, {date})|server':
    'ตอนนี้ {name} คือ: {value} ({person}, {date})',
  'Your changes are still here. With “Keep mine” the next save replaces theirs.':
    'ค่าที่คุณแก้ยังอยู่ ถ้าเลือก “ใช้ค่าของฉัน” การบันทึกครั้งต่อไปจะแทนที่ค่าของเขา',
  'Take theirs': 'ใช้ค่าของเขา',
  'Keep mine': 'ใช้ค่าของฉัน',
  'This model was retired meanwhile. Nothing can be saved until it is restored.':
    'รุ่นนี้ถูกเลิกใช้ระหว่างนี้ บันทึกไม่ได้จนกว่าจะนำกลับมาใช้',
  'This feature was retired or deleted meanwhile. Nothing can be saved.':
    'ฟีเจอร์นี้ถูกเลิกใช้หรือลบไปแล้วระหว่างนี้ จึงบันทึกไม่ได้',

  // Function support: the columns from the server
  'Manage server features': 'จัดการฟีเจอร์ฝั่งเซิร์ฟเวอร์',
  'From server': 'จากเซิร์ฟเวอร์',
  '{name} from server': '{name} จากเซิร์ฟเวอร์',
  'since which app version': 'เริ่มที่แอปเวอร์ชันใด',
  'press a value to edit': 'กดที่ค่าเพื่อแก้ไข',
  'App version|server': 'แอปเวอร์ชัน',
  'Go to server columns': 'ไปที่คอลัมน์เซิร์ฟเวอร์',
  'The server columns show the values for {markets}.': 'คอลัมน์เซิร์ฟเวอร์แสดงค่าของ {markets}',
  'and|markets': 'และ',
  '{first} to {last}|server': '{first} ถึง {last}',
  'On, {version}|server': 'เปิด, {version}',
  '{n} markets|server': '{n} ตลาด',
  'Off until {version}|server': 'ปิดก่อน {version}',
  'Class {sizes}: {values}|server': 'คลาส {sizes}: {values}',
  'Classes {sizes}: {values}|server': 'คลาส {sizes}: {values}',
  'Only the values for {markets}|server': 'เฉพาะค่าของ {markets}',
  'Key of the server columns': 'ความหมายของสัญลักษณ์ในคอลัมน์เซิร์ฟเวอร์',
  'Server|key': 'เซิร์ฟเวอร์',
  'on since that app': 'เปิดตั้งแต่แอปนี้',
  'app not released yet': 'จะเปิดเมื่อแอปนี้ออก',
  'some classes': 'บางคลาส',
  'only that market': 'เฉพาะตลาดนั้น',
  'not the same in each class': 'แต่ละคลาสไม่เหมือนกัน',
  'switched off': 'มีคนกำหนดว่าปิด',
  'starts in a later version': 'เริ่มเปิดในเวอร์ชันหลังจากนี้',
  'a value is missing for at least one class': 'มีอย่างน้อยหนึ่งคลาสที่ยังไม่มีใครกรอกค่า',

  // AC models: the column and the filter
  '{n} of {total} on|server': 'เปิด {n} จาก {total}',
  '{n} of {total} from {version}|server': 'จะเปิด {n} จาก {total} ใน {version}',
  '{n} of {total} off|server': 'ปิด {n} จาก {total}',
  'others not recorded': 'ที่เหลือยังไม่มีข้อมูล',
  '{name}, for a part of the classes or markets': '{name} (เปิดบางคลาสหรือบางตลาด)',
  'Will be on|server': 'จะเปิด',

  // Compare functions
  'No difference in {features}:': 'ไม่ต่างกันทั้ง {features}:',
  'on|compare': 'เปิด',
  'off|compare': 'ปิด',
  'not on in {version}|compare': 'ยังไม่เปิดใน {version}',
  'not on in every version|compare': 'ไม่ได้เปิดในทุกเวอร์ชัน',
  'in part ({value})|compare': 'เปิดบางส่วน ({value})',
  'On: {value}|server': 'เปิด: {value}',
  'Server features are not in this count.': 'ไม่รวมฟีเจอร์ฝั่งเซิร์ฟเวอร์',

  // One feature for several models
  'Set server feature': 'ตั้งฟีเจอร์ฝั่งเซิร์ฟเวอร์',
  'At most {max} classes can be saved at once. The ticked models have {n}.':
    'บันทึกได้ครั้งละไม่เกิน {max} คลาส รุ่นที่เลือกไว้มี {n} คลาส',
  'Set a server feature of {models}': 'ตั้งฟีเจอร์ฝั่งเซิร์ฟเวอร์ของ {models}',
  'One value for all markets of every class. Values for one market stay as they are.':
    'ค่าเดียวใช้กับทุกตลาดของทุกคลาส ค่าเฉพาะตลาดยังอยู่เหมือนเดิม',
  'Server feature': 'ฟีเจอร์ฝั่งเซิร์ฟเวอร์',
  'Choose a feature': 'เลือกฟีเจอร์',
  'Values for one market': 'ค่าเฉพาะตลาด',
  'Values for one market that stay': 'ค่าเฉพาะตลาดที่ยังอยู่',
  'Left out, because they have no classes: {codes}.': 'ข้ามไป เพราะยังไม่มีคลาส: {codes}',
  'None of the ticked models can be changed.': 'ไม่มีรุ่นที่เลือกไว้ที่แก้ได้',
  'Your choice is still here. Apply it to see what it changes now.':
    'ค่าที่คุณเลือกยังอยู่ กดใช้ค่าอีกครั้งเพื่อดูว่าตอนนี้จะเปลี่ยนอะไรบ้าง',
  'This feature was retired or deleted meanwhile. Choose another one.':
    'ฟีเจอร์นี้ถูกเลิกใช้หรือถูกลบไปแล้วระหว่างนี้ ให้เลือกฟีเจอร์อื่น',
  'Version {version} was retired or deleted meanwhile. Choose another one.':
    'เวอร์ชัน {version} ถูกเลิกใช้หรือถูกลบไปแล้วระหว่างนี้ ให้เลือกเวอร์ชันอื่น',
  '{feature} of {models} saved.': 'บันทึก {feature} ของ {models} แล้ว',
};
