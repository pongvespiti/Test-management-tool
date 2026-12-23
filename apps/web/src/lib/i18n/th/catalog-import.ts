/** Import of the AC spec workbook, past imports and the reference class. */
export const TH_CATALOG_IMPORT: Readonly<Record<string, string>> = {
  // Reference class, new model values and the flag
  'Reference|class': 'อ้างอิง',
  'Reference class': 'คลาสอ้างอิง',
  'Not the reference class': 'ไม่ใช่คลาสอ้างอิง',
  'Use as reference class': 'ใช้เป็นคลาสอ้างอิง',
  'Change the reference class': 'เปลี่ยนคลาสอ้างอิง',
  'Reference class of {code}': 'คลาสอ้างอิงของ {code}',
  'Reference class {size}: the workbook has the indoor IDs of this class only.':
    'คลาสอ้างอิง {size}: ไฟล์ Excel มีเลขคอยล์เย็นของคลาสนี้คลาสเดียว',
  'No reference class yet. An import asks which class its IDs belong to.':
    'ยังไม่มีคลาสอ้างอิง ตอนนำเข้าจะถามว่าเลขเป็นของคลาสไหน',
  'The workbook has the indoor IDs of one class only. An import compares its IDs with this class.':
    'ไฟล์ Excel มีเลขคอยล์เย็นของคลาสเดียว ตอนนำเข้าจะเทียบเลขกับคลาสนี้',
  'No reference class': 'ไม่มีคลาสอ้างอิง',
  'Recorded IDs stay where they are. What the last file said is forgotten, so the next import can ask about the IDs again.':
    'เลขที่บันทึกไว้อยู่ที่เดิม แต่ระบบจะลืมเลขของไฟล์ล่าสุด การนำเข้าครั้งต่อไปจึงอาจถามเรื่องเลขอีกครั้ง',
  'Choose|class': 'เลือกคลาส',
  'None|class': 'ไม่มี',
  'Built in or option': 'มีมาในเครื่องหรือเป็นอุปกรณ์เสริม',
  'Built in': 'มีมาในเครื่อง',
  'Option|fitment': 'อุปกรณ์เสริม',
  'Not known': 'ไม่ทราบ',
  'Remote control': 'รีโมต',
  'Remote control code': 'รหัสรีโมต',
  'Manual link': 'ลิงก์คู่มือ',
  '(opens in a new tab)': '(เปิดในแท็บใหม่)',
  'Not in the last file': 'ไม่มีในไฟล์ล่าสุด',
  'Missing since {file}, {date}': 'ไม่มีตั้งแต่ไฟล์ {file} วันที่ {date}',
  'Last import {date}': 'นำเข้าล่าสุด {date}',
  'See what changed': 'ดูสิ่งที่เปลี่ยน',
  'Excel file {file}': 'ไฟล์ Excel {file}',
  'Excel file {file}, imported by {name}': 'ไฟล์ Excel {file} นำเข้าโดย {name}',
  'Excel file, imported by {name}': 'ไฟล์ Excel นำเข้าโดย {name}',
  'Reason or source': 'เหตุผลหรือที่มา',

  // The page and its steps
  'Import from Excel': 'นำเข้าจาก Excel',
  'Past imports': 'การนำเข้าที่ผ่านมา',
  'Past import': 'การนำเข้าที่ผ่านมา',
  'Only leads and managers can import': 'นำเข้าได้เฉพาะหัวหน้าทีมและผู้จัดการ',
  'You can read what earlier imports changed.': 'คุณดูได้ว่าการนำเข้าครั้งก่อนเปลี่ยนอะไร',
  'The file does not say which class its IDs belong to. Choose one class for each model.':
    'ในไฟล์ไม่ได้บอกว่าเลขเป็นของคลาสไหน ให้เลือกหนึ่งคลาสต่อรุ่น',
  'Steps of the import': 'ขั้นตอนการนำเข้า',
  'Check|step': 'ตรวจสอบ',
  'Done|step': 'เสร็จ',
  '{choices} made': 'เลือกแล้ว {choices}',
  'Nothing is saved yet': 'ยังไม่มีการบันทึก',
  'See what was imported': 'ดูสิ่งที่นำเข้า',
  'Choose another file': 'เลือกไฟล์อื่น',
  'Go to AC models': 'ไปที่รุ่นแอร์',
  'Cancel the import?': 'ยกเลิกการนำเข้า?',
  'Cancel the import': 'ยกเลิกการนำเข้า',
  '{choices} will be forgotten. Nothing was saved.':
    'ตัวเลือก {choices}จะหายไป ยังไม่มีอะไรถูกบันทึก',
  'Go on': 'ทำต่อ',
  'The import is not finished. This browser keeps your choices, but not the file: choose the file again to go on.':
    'การนำเข้ายังไม่เสร็จ เบราว์เซอร์นี้เก็บตัวเลือกไว้ให้ แต่ไม่ได้เก็บไฟล์ เลือกไฟล์เดิมอีกครั้งเพื่อทำต่อ',
  'Confirm import': 'ยืนยันนำเข้า',
  '{done} of {total} chosen': 'เลือกแล้ว {done} จาก {total}',
  '{done} of {total} chosen, {open} still open':
    'เลือกแล้ว {done} จาก {total} ยังไม่ได้เลือก {open}',
  'Checking…': 'กำลังตรวจสอบ…',
  'Check the import': 'ตรวจสอบการนำเข้า',
  'Could not check the file': 'ตรวจสอบไฟล์ไม่สำเร็จ',
  'Could not confirm the import': 'ยืนยันการนำเข้าไม่สำเร็จ',

  // Upload
  'Drop the .xlsx file here': 'ลากไฟล์ .xlsx มาวางที่นี่',
  'You check every change before anything is saved.': 'คุณได้ตรวจทุกการเปลี่ยนแปลงก่อนบันทึก',
  'Choose file': 'เลือกไฟล์',
  'Drop one file at a time.': 'วางได้ครั้งละหนึ่งไฟล์',
  '{name} is larger than {size}.': '{name} ใหญ่กว่า {size}',
  '{name} is not an .xlsx file. Open it in Excel and save it as .xlsx.':
    '{name} ไม่ใช่ไฟล์ .xlsx ให้เปิดใน Excel แล้วบันทึกเป็น .xlsx',
  'Your choices for {file} are still here': 'ตัวเลือกของคุณสำหรับ {file} ยังอยู่',
  '{choices} kept in this browser. Choose the file again to go on: TMT keeps no file before you confirm.':
    'เก็บไว้ในเบราว์เซอร์นี้ {choices} เลือกไฟล์เดิมอีกครั้งเพื่อทำต่อ TMT ไม่เก็บไฟล์ก่อนยืนยัน',
  'Start without them': 'เริ่มใหม่โดยไม่ใช้',
  'No model code column found': 'ไม่พบคอลัมน์รหัสรุ่น',
  'Sheet “{sheet}” has no column for the model code. Check that it is the right file.':
    'ชีต “{sheet}” ไม่มีคอลัมน์รหัสรุ่น ตรวจดูว่าเป็นไฟล์ที่ถูกต้อง',
  'Headers in the file: {headers}': 'หัวตารางในไฟล์: {headers}',

  // Notices
  'Your earlier choices were compared with this file': 'เทียบตัวเลือกเดิมของคุณกับไฟล์นี้แล้ว',
  'The catalog changed meanwhile. Nothing was imported.':
    'ข้อมูลรุ่นแอร์เปลี่ยนระหว่างนี้ ยังไม่มีการนำเข้า',
  'Some choices are not possible any more. Nothing was imported.':
    'บางตัวเลือกใช้ไม่ได้แล้ว ยังไม่มีการนำเข้า',
  '{name} saved a change on {date}.': '{name} บันทึกการแก้ไขเมื่อ {date}',
  'The file is being checked again.': 'กำลังตรวจสอบไฟล์อีกครั้ง',
  'The file was checked again. All your choices still fit.':
    'ตรวจสอบไฟล์อีกครั้งแล้ว ตัวเลือกทั้งหมดยังใช้ได้',
  'The file was checked again. {choices} no longer fits and is open again. The others are kept.':
    'ตรวจสอบไฟล์อีกครั้งแล้ว มี {choices}ที่ใช้ไม่ได้และต้องเลือกใหม่ ที่เหลือยังอยู่',
  'The file was checked again. {choices} no longer fit and are open again. The others are kept.':
    'ตรวจสอบไฟล์อีกครั้งแล้ว มี {choices}ที่ใช้ไม่ได้และต้องเลือกใหม่ ที่เหลือยังอยู่',

  // Columns the catalog does not know
  'New function columns': 'คอลัมน์ฟังก์ชันใหม่',
  'Show all {columns}': 'แสดงทั้งหมด {columns}',
  'Not shown: {added} set to Add, {ignored} set to Ignore.':
    'ที่ไม่ได้แสดง: ตั้งเป็น เพิ่ม {added} คอลัมน์ ตั้งเป็น ไม่ใช้ {ignored} คอลัมน์',
  'No function is left: each one has its own column in this file.':
    'ไม่มีฟังก์ชันเหลือให้เลือก เพราะทุกฟังก์ชันมีคอลัมน์ของตัวเองในไฟล์นี้แล้ว',
  'TMT does not know these columns. Add makes a new function, Same as reads the column as a function you have, Ignore leaves it out. The next import remembers it.':
    'TMT ไม่รู้จักคอลัมน์เหล่านี้ เพิ่ม คือสร้างฟังก์ชันใหม่ เหมือนกับ คืออ่านเป็นฟังก์ชันที่มีอยู่ ไม่ใช้ คือไม่นำเข้า ครั้งต่อไประบบจะจำไว้',
  'Add|function': 'เพิ่ม',
  'Same as': 'เหมือนกับ',
  Ignore: 'ไม่ใช้',
  'in {group}': 'ในกลุ่ม {group}',
  '{name} in {group}': '{name} ในกลุ่ม {group}',
  'No marks in this column': 'ไม่มีเครื่องหมายในคอลัมน์นี้',
  'It has no group or its name is too long, so it cannot be added.':
    'เพิ่มไม่ได้ เพราะไม่มีกลุ่มหรือชื่อยาวเกินไป',
  'Same function as {name}': 'เป็นฟังก์ชันเดียวกับ {name}',
  'Choose a function': 'เลือกฟังก์ชัน',
  'What to do with {name}': 'จะทำอย่างไรกับ {name}',

  // Models the file does not have
  'Models that are not in the file': 'รุ่นที่ไม่อยู่ในไฟล์',
  'The file has new codes. Say whether one of them is the same model under a new code. It then keeps its IDs, spec and history.':
    'ในไฟล์มีรหัสใหม่ ให้บอกว่ามีรหัสไหนเป็นรุ่นเดิมที่เปลี่ยนรหัสหรือไม่ ถ้าใช่ เลข สเปค และประวัติจะตามไปด้วย',
  'Two models': 'คนละรุ่น',
  'Same model, new code': 'รุ่นเดิม เปลี่ยนรหัส',
  'New code of {code}': 'รหัสใหม่ของ {code}',
  'Choose the code': 'เลือกรหัส',
  'What {code} is': '{code} คืออะไร',

  // One class for each model
  'Class for each model': 'คลาสของแต่ละรุ่น',
  'Search model…': 'ค้นหารุ่น…',
  'Which models': 'รุ่นที่แสดง',
  'Still open|choice': 'ยังไม่ได้เลือก',
  Chosen: 'เลือกแล้ว',
  'No IDs in the file': 'ในไฟล์ไม่มีเลข',
  'Label for all': 'ป้ายของทุกรุ่น',
  'Tick all shown models': 'ติ๊กทุกรุ่นที่แสดง',
  'Tick {code}': 'ติ๊ก {code}',
  'Ticked models': 'รุ่นที่ติ๊กไว้',
  '{models} ticked': 'ติ๊กไว้ {models}',
  '({n} not shown)': '({n} รุ่นไม่ได้แสดงอยู่)',
  'Class for all of them': 'คลาสของทุกรุ่นที่ติ๊ก',
  'Fill in': 'ใส่คลาส',
  'Leave the IDs out': 'ไม่นำเลขเข้า',
  'Class of {code}': 'คลาสของ {code}',
  'Label: {code}': 'ป้าย: {code}',
  'Not chosen yet': 'ยังไม่ได้เลือก',
  'Class chosen': 'เลือกคลาสแล้ว',
  'IDs left out': 'ไม่นำเลขเข้า',
  'None|ids': 'ไม่มี',
  'Not read': 'อ่านไม่ได้',
  'Only indoor IDs are in the file. “Leave the IDs out” still adds the model with its spec. You can record the IDs later. The label can be changed in each row.':
    'ในไฟล์มีเฉพาะเลขคอยล์เย็น ถ้าเลือก “ไม่นำเลขเข้า” ยังเพิ่มรุ่นและสเปคให้ แล้วค่อยบันทึกเลขภายหลังได้ เปลี่ยนป้ายทีละแถวได้',
  'Class that is not in the list': 'คลาสที่ไม่มีในรายการ',
  'New class (size)': 'คลาสใหม่ (ขนาด)',
  'The import adds it to the list when you confirm.': 'ระบบจะเพิ่มในรายการตอนกดยืนยัน',
  'Class {size} (reference)': 'คลาส {size} (อ้างอิง)',
  'Class {size} (new in the list)': 'คลาส {size} (เพิ่มใหม่ในรายการ)',

  // IDs that differ
  'IDs to choose': 'เลขที่ต้องเลือก',
  'The IDs belong to': 'เลขเป็นของ',
  'IDs of {code}': 'เลขของ {code}',
  'The class you choose becomes the reference class. Nothing is saved before you confirm the import.':
    'คลาสที่เลือกจะเป็นคลาสอ้างอิง ยังไม่มีการบันทึกจนกว่าจะยืนยันการนำเข้า',
  'Use this choice': 'ใช้ตัวเลือกนี้',
  '{code} {place}: not recorded. The file has {id}.':
    '{code} {place}: ยังไม่มีข้อมูล ในไฟล์เป็น {id}',
  '{code} {place}: {old} came from an Excel file on {date}. The file has {id}.':
    '{code} {place}: {old} มาจากไฟล์ Excel เมื่อ {date} ในไฟล์นี้เป็น {id}',
  '{code} {place}: {name} typed {old} on {date}. The file has {id}.':
    '{code} {place}: {name} กรอก {old} เมื่อ {date} ในไฟล์เป็น {id}',
  'What to do with the IDs of {code}': 'จะทำอย่างไรกับเลขของ {code}',
  'Keep {ids}': 'ใช้เลขเดิม {ids}',
  'Keep it as it is': 'คงไว้อย่างเดิม',
  'Nothing changes. You are not asked again for the same file value.':
    'ไม่มีอะไรเปลี่ยน และจะไม่ถามซ้ำถ้าไฟล์ยังเป็นค่านี้',
  '{ids} is a new set': '{ids} เป็นเลขชุดใหม่',
  'For units that now have other IDs. Asks for the start date.':
    'เครื่องเปลี่ยนไปใช้เลขอื่นแล้ว ต้องใส่วันที่เริ่มใช้',
  '{ids} corrects a wrong ID': '{ids} แก้เลขที่บันทึกผิด',
  'Asks for a reason. The outdoor IDs stay. No other class uses this set.':
    'ต้องกรอกเหตุผล เลขคอยล์ร้อนคงเดิม ไม่มีคลาสอื่นใช้ชุดนี้',
  'Asks for a reason. The outdoor IDs stay. {codes} keep the set as it is.':
    'ต้องกรอกเหตุผล เลขคอยล์ร้อนคงเดิม ส่วน {codes} ยังใช้เลขชุดเดิม',
  'Starts on': 'เริ่มใช้วันที่',
  'The file has only indoor IDs. Outdoor {ids} stay with the previous set and are not carried over.':
    'ไฟล์มีเฉพาะเลขคอยล์เย็น เลขคอยล์ร้อน {ids} อยู่กับชุดก่อนหน้า ไม่ยกมาให้',
  'The file has only indoor IDs.': 'ไฟล์มีเฉพาะเลขคอยล์เย็น',
  'These four IDs are in the catalog already, with this label.':
    'เลขทั้งสี่มีในระบบแล้ว และใช้ป้ายนี้',

  // Answers that are not possible
  'This answer is not possible. Choose another one.': 'เลือกแบบนี้ไม่ได้ ให้เลือกอย่างอื่น',
  'Another column of the file is this function already. Choose another one.':
    'คอลัมน์อื่นในไฟล์เป็นฟังก์ชันนี้แล้ว ให้เลือกฟังก์ชันอื่น',
  'Another model already has the class code {code}. Choose another class.':
    'รุ่นอื่นใช้รหัสคลาส {code} แล้ว ให้เลือกคลาสอื่น',
  'This class is retired. Restore it in Manage lists, or choose another one.':
    'คลาสนี้เลิกใช้แล้ว ให้นำกลับมาใช้ที่จัดการรายการ หรือเลือกคลาสอื่น',
  'The same four IDs already have the label {label}. Choose that label here too.':
    'เลขทั้งสี่นี้ใช้ป้าย {label} อยู่แล้ว ให้เลือกป้ายเดียวกัน',
  'Choose a day from {from} to {to}.': 'เลือกวันตั้งแต่ {from} ถึง {to}',

  // Summary of the file
  '{models} in the file:': 'ในไฟล์มี {models}:',
  '{added} added, {changed} changed, {warned} only a warning, {same} the same.':
    'เพิ่ม {added} เปลี่ยน {changed} มีแค่คำเตือน {warned} เหมือนเดิม {same}',
  '{models} of TMT is not in this file.': 'และมี {models}ในระบบที่ไม่อยู่ในไฟล์นี้',
  '{models} of TMT are not in this file.': 'และมี {models}ในระบบที่ไม่อยู่ในไฟล์นี้',
  'Marks in the file': 'เครื่องหมายในไฟล์',
  'blank|mark': 'ว่าง',

  // Warnings
  Warnings: 'คำเตือน',
  '{n}, they do not stop the import': '{n} ข้อ นำเข้าต่อได้',
  'Show all {warnings}': 'แสดงทั้งหมด {warnings}',
  'Open model': 'เปิดหน้ารุ่น',
  'Set to not known': 'เปลี่ยนเป็นไม่ทราบ',
  'Use the file value': 'ใช้ค่าในไฟล์',
  'Add class {size}': 'เพิ่มคลาส {size}',
  Nothing: 'ว่าง',
  '{cell}: blank in the file. You chose to set it to not known.':
    '{cell}: ในไฟล์ว่าง คุณเลือกเปลี่ยนเป็นไม่ทราบ',
  '{cell}: blank in the file. {value} is kept.': '{cell}: ในไฟล์ว่าง ยังใช้ค่าเดิม {value}',
  '{place}: no ID in the file. {value} of {class} is kept.':
    '{place}: ในไฟล์ไม่มีเลข ยังใช้ {value} ของ {class}',
  '{field}: blank in the file. {value} is kept.': '{field}: ในไฟล์ว่าง ยังใช้ค่าเดิม {value}',
  '{field}: {value} was typed in TMT. You chose {file} of the file.':
    '{field}: {value} กรอกใน TMT คุณเลือกใช้ {file} จากไฟล์',
  '{field}: the file has {file}. {value} was typed in TMT and is kept.':
    '{field}: ในไฟล์เป็น {file} ยังใช้ {value} ที่กรอกใน TMT',
  'Market status: the file has {file}. Discontinued is kept.':
    'สถานะในตลาด: ในไฟล์เป็น {file} ยังคงเป็นเลิกขาย',
  'Market status is not in the file. The model is added as Current.':
    'ในไฟล์ไม่มีสถานะในตลาด จะเพิ่มรุ่นเป็นขายอยู่',
  '{field}: not in the file. The model is added without it.':
    '{field}: ไม่มีในไฟล์ จะเพิ่มรุ่นโดยเว้นว่างไว้',
  'class {size} is not in the class list. You chose to add class {size} when you confirm.':
    'คลาส {size} ไม่อยู่ในรายการคลาส คุณเลือกเพิ่มคลาส {size} ตอนกดยืนยัน',
  'class {size} is not in the class list. The IDs are left out and the next file asks again.':
    'คลาส {size} ไม่อยู่ในรายการคลาส จะไม่นำเลขเข้า และจะถามอีกครั้งในไฟล์ถัดไป',
  'the reference class {class} is retired. The IDs of the file are skipped.':
    'คลาสอ้างอิง {class} เลิกใช้แล้ว จะข้ามเลขในไฟล์',
  'this model is retired. Nothing of it is imported until it is restored.':
    'รุ่นนี้เลิกใช้แล้ว จะไม่นำเข้าจนกว่าจะนำกลับมาใช้',
  'Column “{name}” ({group}): the function is retired, so the column is not read.':
    'คอลัมน์ “{name}” ({group}): ฟังก์ชันนี้เลิกใช้แล้ว จึงไม่อ่านคอลัมน์นี้',
  'Column “{name}” ({group}) is not read: “{other}” is the same function.':
    'ไม่อ่านคอลัมน์ “{name}” ({group}) เพราะ “{other}” เป็นฟังก์ชันเดียวกัน',
  'still not in the file. It stays in the list with a flag.':
    'ยังไม่มีในไฟล์ ยังอยู่ในรายการและมีเครื่องหมายบอก',
  'not in this file. It stays in the list with a flag.':
    'ไม่มีในไฟล์นี้ ยังอยู่ในรายการและมีเครื่องหมายบอก',
  'row {row}, {cell}: “{text}” is not a mark. The cell is not read.':
    'แถว {row} {cell}: “{text}” ไม่ใช่เครื่องหมายที่รู้จัก จึงไม่อ่านช่องนี้',
  'row {row}, {place}: “{text}” is not an ID. It is not read.':
    'แถว {row} {place}: “{text}” ไม่ใช่เลข จึงไม่อ่าน',
  'row {row}, {field}: “{text}” cannot be read.': 'แถว {row} {field}: อ่าน “{text}” ไม่ได้',
  'row {row}: “{text}” is neither app nor remote. Its marks are not read.':
    'แถว {row}: “{text}” ไม่ใช่ทั้งแอปและรีโมต จึงไม่อ่านเครื่องหมายในแถวนี้',
  'there is no row for “{path}”. That spec stays as it is.':
    'ไม่มีแถวของ “{path}” สเปคส่วนนั้นคงเดิม',
  'Row {row}: there is no model code. The row is not read.':
    'แถว {row}: ไม่มีรหัสรุ่น จึงไม่อ่านแถวนี้',
  'Row {row}: “{text}” is not a model code. The model is not read.':
    'แถว {row}: “{text}” ไม่ใช่รหัสรุ่น จึงไม่อ่านรุ่นนี้',
  'the file has this model more than once (rows {rows}). Row {first} counts.':
    'ในไฟล์มีรุ่นนี้มากกว่าหนึ่งครั้ง (แถว {rows}) ใช้แถว {first}',
  'Column “{name}” ({group}) is there more than once ({columns}). Column {first} counts.':
    'มีคอลัมน์ “{name}” ({group}) มากกว่าหนึ่งคอลัมน์ ({columns}) ใช้คอลัมน์ {first}',
  'Column {column} has cells but no header. The column is not read.':
    'คอลัมน์ {column} มีข้อมูลแต่ไม่มีหัวตาราง จึงไม่อ่านคอลัมน์นี้',
  'Column {column}: the header “{text}” is too long. The column is not read.':
    'คอลัมน์ {column}: หัวตาราง “{text}” ยาวเกินไป จึงไม่อ่านคอลัมน์นี้',
  'The sheet is too large. Only the rows up to {row} are read.': 'ชีตใหญ่เกินไป อ่านถึงแถว {row}',

  // List of changes
  'Other changes': 'การเปลี่ยนแปลงอื่น',
  'Kind of change': 'ประเภทการเปลี่ยนแปลง',
  'Other|changes': 'อื่น ๆ',
  IDs: 'เลข',
  'New model': 'รุ่นใหม่',
  'New function': 'ฟังก์ชันใหม่',
  'New class size': 'คลาสใหม่',
  'New code': 'รหัสใหม่',
  'Model details': 'ข้อมูลรุ่น',
  'Nothing changes: TMT has everything this file says.':
    'ไม่มีอะไรเปลี่ยน ข้อมูลในไฟล์นี้มีใน TMT ครบแล้ว',
  'Nothing changed.': 'ไม่มีอะไรเปลี่ยน',
  'Nothing else changes.': 'ไม่มีอย่างอื่นเปลี่ยน',
  Where: 'ตำแหน่ง',
  'Manual|document': 'คู่มือ',
  'No model in the file': 'ในไฟล์ไม่มีรุ่น',
  'The sheet has a column for the model code, but no code in it. Nothing was changed.':
    'ในชีตมีคอลัมน์รหัสรุ่น แต่ไม่มีรหัสเลย ยังไม่มีอะไรเปลี่ยน',
  'Where|import': 'ที่ไหน',
  'Type|change': 'ประเภท',
  'Now and after import': 'ปัจจุบันและหลังนำเข้า',
  'Change class': 'เปลี่ยนคลาส',
  'Change class: {code}': 'เปลี่ยนคลาส: {code}',
  'Change|label': 'เปลี่ยน',
  'Change the label: {code}': 'เปลี่ยนป้าย: {code}',
  'Show all {changes}': 'แสดงทั้งหมด {changes}',
  becomes: 'เปลี่ยนเป็น',
  'from {date}': 'ตั้งแต่ {date}',
  'The value now was typed in TMT': 'ค่าปัจจุบันกรอกใน TMT',
  'No market': 'ไม่มีตลาด',
  'No gen': 'ไม่มี Gen',
  'Added to the list of functions': 'เพิ่มในรายการฟังก์ชัน',
  'Added to the list of classes': 'เพิ่มในรายการคลาส',
  'The whole model': 'ทั้งรุ่น',

  // Done and past imports
  '{name}, {date}. {changed} changed or added, {same} stayed the same.':
    '{name}, {date} เปลี่ยนหรือเพิ่ม {changed} เหมือนเดิม {same} รุ่น',
  'The file had nothing new. Nothing changed.': 'ไฟล์ไม่มีอะไรใหม่ ไม่มีอะไรเปลี่ยน',
  'What was imported': 'สิ่งที่นำเข้า',
  Count: 'จำนวน',
  'and {n} more': 'และอีก {n}',
  'Show in History': 'ดูในประวัติ',
  'Open lists': 'เปิดรายการ',
  'Every change is in History with the file name. TMT does not undo a whole import. Correct a value on its model page.':
    'ทุกการเปลี่ยนแปลงอยู่ในประวัติพร้อมชื่อไฟล์ ระบบไม่มีปุ่มย้อนการนำเข้าทั้งไฟล์ ให้แก้ค่าที่หน้ารุ่นนั้น',
  'Models added': 'เพิ่มรุ่น',
  'Models with a new code': 'รุ่นที่เปลี่ยนรหัส',
  'Functions added to the list': 'เพิ่มฟังก์ชันในรายการ',
  'Classes added to the list': 'เพิ่มคลาสในรายการ',
  'New SW/EEPROM sets': 'เลขชุดใหม่',
  'Corrected SW/EEPROM sets': 'เลขที่แก้ให้ถูก',
  'New reference class': 'คลาสอ้างอิงใหม่',
  'Spec changes': 'สเปคที่เปลี่ยน',
  'Market status changed': 'สถานะในตลาดที่เปลี่ยน',
  'Model details changed': 'ข้อมูลรุ่นที่เปลี่ยน',
  'Models not in this file, kept': 'รุ่นที่ไม่อยู่ในไฟล์ ยังเก็บไว้',
  'Each confirmed import is listed here with what it changed.':
    'การนำเข้าที่ยืนยันแล้วจะอยู่ที่นี่ พร้อมสิ่งที่เปลี่ยน',
  'Models in the file': 'รุ่นในไฟล์',
  'Sheet “{sheet}”': 'ชีต “{sheet}”',
};
