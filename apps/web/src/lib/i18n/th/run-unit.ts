/** The unit of a run: its state and editor on the run page, the new run form, copies and re-runs. */
export const TH_RUN_UNIT: Readonly<Record<string, string>> = {
  // States (picture 10b)
  'Unit not confirmed': 'ยังไม่ยืนยันเครื่อง',
  'Reading rejected': 'เลขที่อ่านถูกปฏิเสธ',
  'ID corrected later': 'แก้เลขภายหลัง',
  'Approved, other IDs': 'อนุมัติแล้ว ใช้เลขอื่น',
  'Known set': 'มีชุดนี้ในระบบ',
  'No IDs for this class': 'คลาสนี้ยังไม่มีข้อมูลเลข',
  'No unit': 'ไม่มีเครื่อง',
  'No unit is recorded for this run.': 'รอบนี้ยังไม่ได้บันทึกเครื่องที่ทดสอบ',
  'IDs of {run}, only offered': 'เลขของ {run} เสนอให้เท่านั้น',
  'No IDs are offered. Read them from the unit.': 'ไม่มีเลขเสนอให้ ให้อ่านเลขจากเครื่อง',
  'Sent by {name}, {date}.': 'ส่งโดย {name}, {date}',
  'Approved by {name}, {date}.': 'อนุมัติโดย {name}, {date}',
  '{name}, {date}': '{name}, {date}',
  'Recorded as {before}, corrected to {after} by {name}, {date}.':
    'บันทึกไว้เป็น {before} แก้เป็น {after} โดย {name}, {date}',
  'The run keeps the ID as recorded in it.': 'รอบนี้ยังเก็บเลขตามที่บันทึกไว้ในรอบ',
  'Read as {before}, approved as {after} by {name}, {date}.':
    'อ่านได้ {before} อนุมัติเป็น {after} โดย {name}, {date}',
  'Read as Final, corrected to Develop': 'อ่านไว้เป็น Final แก้เป็น Develop แล้ว',
  'The set is now Final, but this run tested it as Develop. To test again, make a re-run.':
    'ตอนนี้ชุดเป็น Final แต่รอบนี้ทดสอบตอนเป็น Develop ถ้าจะทดสอบอีกให้ทำรอบทดสอบซ้ำ',
  'Environment says {environment}, the unit was read as {read}.':
    'สภาพแวดล้อมเขียนว่า {environment} แต่อ่านจากเครื่องได้ {read}',
  'Nothing to do here.': 'ไม่ต้องทำอะไร',
  'Record the unit': 'บันทึกเครื่อง',
  'Same IDs': 'เลขเดิม',
  'Type other IDs': 'พิมพ์เลขอื่น',
  'Read again': 'อ่านเลขใหม่',
  'Change|unit': 'เปลี่ยน',
  'Could not load the unit of this run': 'โหลดเครื่องของรอบนี้ไม่ได้',

  // Editor (pictures 10 and 10c)
  'Environment: unit tested': 'สภาพแวดล้อม: เครื่องที่ทดสอบ',
  'Unit tested': 'เครื่องที่ทดสอบ',
  'From the environment: {values}': 'จากสภาพแวดล้อม: {values}',
  'Fill in|unit': 'ใส่ค่าเหล่านี้',
  'Choose a model': 'เลือกรุ่น',
  'No model found': 'ไม่พบรุ่น',
  'Could not load the AC models': 'โหลดรุ่นแอร์ไม่ได้',
  'Choose the model first': 'เลือกรุ่นก่อน',
  'Choose the class first': 'เลือกคลาสก่อน',
  'Choose the class': 'เลือกคลาส',
  'Choose the set': 'เลือกชุด',
  'Current set': 'ชุดปัจจุบัน',
  'Only in earlier runs': 'มีเฉพาะในรอบก่อนหน้า',
  'Other IDs': 'เลขอื่น',
  'Other IDs, type them…': 'เลขอื่น พิมพ์เอง…',
  'When the unit shows other IDs than these. A lead or manager then approves the set.':
    'ใช้เมื่อเลขที่อ่านได้ไม่ตรงกับชุดเหล่านี้ แล้วหัวหน้าทีมหรือผู้จัดการจะอนุมัติชุดนั้น',
  'Read the IDs from the unit first, then choose the set that matches.':
    'อ่านเลขจากเครื่องก่อน แล้วเลือกชุดที่ตรงกัน',
  'Type the four IDs read from the unit: SW and EEPROM, indoor and outdoor.':
    'พิมพ์เลขทั้งสี่ที่อ่านจากเครื่อง คือ SW และ EEPROM ของคอยล์เย็นและคอยล์ร้อน',
  'They become the first set after approval.': 'จะเป็นชุดแรกของคลาสเมื่ออนุมัติแล้ว',
  'Leave an ID empty when it was not read.': 'เลขที่ไม่ได้อ่านให้เว้นว่างไว้',
  'Recorded|catalog': 'ที่บันทึกไว้',
  'Read from this unit': 'อ่านจากเครื่องนี้',
  'Different|id': 'ต่างกัน',
  'Not read|id': 'ไม่ได้อ่าน',
  '{places} is different. What happened?': '{places} ไม่ตรงกัน เกิดอะไรขึ้น',
  '{places} are different. What happened?': '{places} ไม่ตรงกัน เกิดอะไรขึ้น',
  'The record has no {places}. What happened?': 'ข้อมูลที่บันทึกไว้ไม่มี {places} เกิดอะไรขึ้น',
  'Choose the set that fits, or type what is missing.': 'เลือกชุดที่ตรงกัน หรือพิมพ์เลขที่ขาด',
  'After approval {code} has this set from the test date.':
    'เมื่ออนุมัติ {code} จะใช้ชุดนี้ตั้งแต่วันที่ทดสอบ',
  'After approval {code} has this set from the day you save it.':
    'เมื่ออนุมัติ {code} จะใช้ชุดนี้ตั้งแต่วันที่บันทึก',
  'The recorded set becomes the previous one.': 'ชุดที่บันทึกไว้จะเป็นชุดก่อนหน้า',
  '{before} to {after}|id': '{before} เป็น {after}',
  'Asks to correct {changes}.': 'ขอแก้ {changes}',
  'Asks to add {ids}.': 'ขอเพิ่ม {ids}',
  'Also touches {runs}.': 'และมีผลกับ {runs} ด้วย',
  'I typed it wrong': 'พิมพ์ผิด',
  'Back to the field. Nothing is sent.': 'กลับไปแก้ที่ช่อง ไม่มีการส่งคำขอ',
  'This unit is': 'เครื่องนี้เป็น',
  'The set is Final now. Say what this unit was when it was tested.':
    'ตอนนี้ชุดนี้เป็น Final ให้บอกว่าตอนทดสอบเครื่องนี้เป็นอะไร',
  'A request with these IDs waits. You can keep testing.':
    'มีคำขอที่ใช้เลขชุดนี้รออนุมัติอยู่ ระหว่างนี้ทดสอบต่อได้',
  'A request with these IDs waits. This run joins it.':
    'มีคำขอที่ใช้เลขชุดนี้รออนุมัติอยู่ รอบนี้จะรวมกับคำขอนั้น',
  'Environment rows that change when you save': 'แถวในสภาพแวดล้อมที่จะเปลี่ยนเมื่อบันทึก',
  'empty|value': 'ว่าง',
  '{list} and {last}': '{list} และ {last}',
  '{list} and {n} more|runs': '{list} และอีก {n} รอบ',
  'and {n} more|runs': 'และอีก {n} รอบ',
  'Save and send for approval': 'บันทึกและส่งขออนุมัติ',
  'A lead or manager checks it. You can keep testing.':
    'หัวหน้าทีมหรือผู้จัดการจะตรวจให้ ระหว่างนี้ทดสอบต่อได้',
  'Remove unit': 'เอาเครื่องออก',
  'Remove the unit of {run}?': 'เอาเครื่องออกจาก {run} ไหม',
  'Use this when the run tested no AC unit.': 'ใช้เมื่อรอบนี้ไม่ได้ทดสอบเครื่องปรับอากาศ',
  'Its request is withdrawn, unless another run belongs to it.':
    'คำขอของรอบนี้จะถูกถอน ยกเว้นเมื่อมีรอบอื่นอยู่ในคำขอเดียวกัน',
  'Could not save the unit': 'บันทึกเครื่องไม่ได้',
  'Unit of {run} saved.': 'บันทึกเครื่องของ {run} แล้ว',
  'Unit of {run} saved and sent for approval.': 'บันทึกเครื่องของ {run} และส่งขออนุมัติแล้ว',
  'Unit of {run} removed.': 'เอาเครื่องออกจาก {run} แล้ว',
  'The record of this class changed meanwhile': 'ข้อมูลของคลาสนี้ถูกเปลี่ยนไประหว่างนี้',
  'Nothing was saved. Look at the unit again, answer what is asked and save again.':
    'ยังไม่ได้บันทึก ให้ดูเครื่องอีกครั้ง ตอบคำถามที่ขึ้นมา แล้วบันทึกใหม่',
  'The class does not use this set any more.': 'คลาสนี้ไม่ได้ใช้ชุดนี้แล้ว',

  // New run, copy, re-run and completing a plan
  'Unit tested (optional)': 'เครื่องที่ทดสอบ (ไม่บังคับ)',
  'Create test run and send for approval': 'สร้างรอบการทดสอบและส่งขออนุมัติ',
  'Run {code} created with {cases}. Its unit waits for approval.':
    'สร้างรอบ {code} พร้อม {cases} แล้ว เครื่องที่ทดสอบรออนุมัติ',
  '{code} is copied without its IDs. Confirm them on the page of the new run.':
    'คัดลอก {code} โดยไม่มีเลข ให้ยืนยันเลขในหน้าของรอบใหม่',
  'The unit is not copied.': 'ไม่คัดลอกเครื่อง',
  'Units that are not settled': 'เครื่องที่ยังไม่เรียบร้อย',
  'Develop or Final is not answered': 'ยังไม่ได้ตอบว่า Develop หรือ Final',
  'After completing, the unit cannot be read again until the plan is reopened.':
    'เมื่อแผนเสร็จแล้ว จะอ่านเลขใหม่ไม่ได้จนกว่าจะเปิดแผนอีกครั้ง',
  'A lead or manager can still approve.': 'หัวหน้าทีมหรือผู้จัดการยังอนุมัติได้',

  // Missing answers
  'Choose the set that matches the unit': 'เลือกชุดที่ตรงกับเครื่อง',
  'Choose the set that fits, or type the missing ID': 'เลือกชุดที่ตรงกัน หรือพิมพ์เลขที่ขาด',
  'Say what happened': 'บอกว่าเกิดอะไรขึ้น',
  'Choose Develop or Final': 'เลือก Develop หรือ Final',
  'The chosen set does not have the IDs of the unit': 'ชุดที่เลือกไม่มีเลขที่อ่านจากเครื่อง',
  'This class is retired, so it gets no new set. Restore it first, or choose one of its sets.':
    'คลาสนี้เลิกใช้แล้วจึงเพิ่มชุดใหม่ไม่ได้ ให้นำกลับมาใช้ก่อน หรือเลือกชุดที่มีอยู่',
};
