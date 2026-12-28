/** Thai wording of requests to change model data. */
export const TH_CATALOG_PROPOSALS: Readonly<Record<string, string>> = {
  // Menu, kinds and states
  'Model data approvals': 'อนุมัติข้อมูลรุ่น',
  '{n} waiting|requests': 'รออนุมัติ {n} รายการ',
  'New SW/EEPROM set': 'เลขชุดใหม่',
  'Withdrawn|request': 'ถอนคำขอแล้ว',

  // The page
  'Model data that testers want to change.': 'ข้อมูลรุ่นแอร์ที่ผู้ทดสอบขอเปลี่ยน',
  'A lead or manager decides. You can withdraw your own request while it waits.':
    'หัวหน้าทีมหรือผู้จัดการเป็นผู้ตัดสิน คุณถอนคำขอของตัวเองได้ระหว่างรออนุมัติ',
  'To propose something new, open the class on its model page, or the unit in a run.':
    'ถ้าต้องการเสนอเรื่องใหม่ ให้เปิดคลาสในหน้ารุ่น หรือเปิดเครื่องในรอบการทดสอบ',
  'Waiting for approval': 'รออนุมัติ',
  Decided: 'ตัดสินแล้ว',
  'My proposals': 'คำขอของฉัน',
  'Search model or class code': 'ค้นหารุ่นหรือรหัสคลาส',
  'Search model or class code…': 'ค้นหารุ่นหรือรหัสคลาส…',
  'No request waits': 'ไม่มีคำขอที่รออนุมัติ',
  'No request was decided yet': 'ยังไม่มีคำขอที่ตัดสินแล้ว',
  'You have sent no request yet': 'คุณยังไม่ได้ส่งคำขอ',
  'No request matches': 'ไม่พบคำขอที่ตรงกับเงื่อนไข',
  'Could not open the request': 'เปิดคำขอไม่ได้',
  'Request|proposal': 'เรื่อง',
  'What changes': 'สิ่งที่เปลี่ยน',
  'What you proposed': 'สิ่งที่เสนอ',
  'Read in': 'อ่านใน',
  'Sent by': 'ผู้ส่ง',
  'Status and answer': 'สถานะและคำตอบ',
  'Sent {date}': 'ส่งเมื่อ {date}',
  '{code} has no IDs yet.': '{code} ยังไม่มีเลข',
  'Starts {date}': 'เริ่มใช้ {date}',
  'Review|request': 'ตรวจ',
  'Review the request for {code}': 'ตรวจคำขอของ {code}',
  'Withdraw|request': 'ถอนคำขอ',
  'Withdraw the request for {code}': 'ถอนคำขอของ {code}',
  'Withdraw the request for {code}?': 'ถอนคำขอของ {code} ใช่ไหม',
  'The record does not change. The request stays in the list as withdrawn.':
    'ข้อมูลที่บันทึกไว้ไม่เปลี่ยน คำขอยังอยู่ในรายการโดยมีสถานะถอนคำขอแล้ว',
  'Request for {code} withdrawn.': 'ถอนคำขอของ {code} แล้ว',
  'Could not withdraw the request': 'ถอนคำขอไม่ได้',
  'It was decided meanwhile. Close this to see the answer.':
    'มีคนตัดสินคำขอนี้ไปแล้ว ปิดหน้าต่างนี้เพื่อดูคำตอบ',
  'A person of another project': 'ผู้ใช้จากโปรเจกต์อื่น',
  'The old ID stays in use until a decision.': 'ระหว่างนี้ยังใช้เลขเดิม',
  'You can keep testing.': 'ระหว่างนี้ทดสอบต่อได้',

  // The opened request: what was sent
  'Recorded ID and right ID': 'เลขที่บันทึกไว้และเลขที่ถูก',
  'Recorded set and new set': 'ชุดที่บันทึกไว้และชุดใหม่',
  '{places} was not read.': 'ยังไม่ได้อ่าน {places}',
  '{places} were not read.': 'ยังไม่ได้อ่าน {places}',
  'The recorded value stays there.': 'ตรงนั้นยังใช้ค่าที่บันทึกไว้',
  'App {version}': 'แอป {version}',
  'App {version} test build': 'แอป {version} บิลด์ทดสอบ',
  'no test date': 'ไม่มีวันที่ทดสอบ',
  'Run deleted': 'รอบการทดสอบถูกลบแล้ว',
  'Evidence no.': 'เลขหลักฐาน',
  'Tested in another project: the project, plan and run page are not shown.':
    'ทดสอบในโปรเจกต์อื่น จึงไม่แสดงชื่อโปรเจกต์ แผน และหน้ารอบการทดสอบ',

  // What an approval does
  'If you approve': 'ถ้าอนุมัติ',
  'If it is approved': 'ถ้าได้รับอนุมัติ',
  'The record is corrected. Only {code} uses it.': 'แก้เลขที่บันทึกไว้ มีแค่ {code} ที่ใช้ชุดนี้',
  'The record of {codes} is corrected.': 'แก้เลขที่บันทึกไว้ของ {codes}',
  'The old ID stays in History.': 'เลขเดิมยังอยู่ในประวัติ',
  '{codes} has the same record and keeps it, unless you tick it.':
    '{codes} บันทึกไว้เหมือนกันและจะคงเดิม เว้นแต่คุณจะติ๊กเลือก',
  '{codes} have the same record and keep it, unless you tick them.':
    '{codes} บันทึกไว้เหมือนกันและจะคงเดิม เว้นแต่คุณจะติ๊กเลือก',
  '{code} uses the new set from {date}.': '{code} ใช้ชุดใหม่ตั้งแต่ {date}',
  '{code} gets this set. Its start is not known.': '{code} จะใช้ชุดนี้ โดยไม่ทราบวันเริ่ม',
  'It is the first set of {code}.': 'เป็นชุดแรกของ {code}',
  'The set recorded now ends on that day and becomes the previous set.':
    'ชุดที่บันทึกไว้ตอนนี้สิ้นสุดในวันนั้นและเป็นชุดก่อนหน้า',
  '{id} was recorded for the same day and is replaced.':
    '{id} บันทึกไว้ในวันเดียวกันและจะถูกแทนที่',
  'This unit was read before the recorded set started ({date}).':
    'เครื่องนี้อ่านเลขก่อนวันที่ชุดที่บันทึกไว้เริ่มใช้ ({date})',
  'With this start its set becomes the current one.': 'ด้วยวันเริ่มนี้ ชุดนี้จะเป็นชุดปัจจุบัน',
  '{code} gets this as an earlier set, used from {from} to {to}.':
    '{code} จะได้ชุดนี้เป็นชุดก่อนหน้า ใช้ตั้งแต่ {from} ถึง {to}',
  'The set recorded now stays the current one.': 'ชุดที่บันทึกไว้ตอนนี้ยังเป็นชุดปัจจุบัน',
  '{id} then ends on {date}.': '{id} จะสิ้นสุดในวันที่ {date}',
  'The start {start} is before the start of the recorded set ({date}). An earlier set is saved only when the unit was read between its start and the next recorded start. Change the start under Edit before approving, or reject the request.':
    'วันเริ่ม {start} อยู่ก่อนวันเริ่มของชุดที่บันทึกไว้ ({date}) ระบบบันทึกเป็นชุดก่อนหน้าได้เฉพาะเมื่ออ่านเลขจากเครื่องในช่วงตั้งแต่วันเริ่มนั้นจนถึงวันเริ่มของชุดถัดไป เปลี่ยนวันเริ่มใน แก้ไขก่อนอนุมัติ หรือปฏิเสธคำขอ',
  'Another set already starts on {start}, so the order of the two is not known. Choose another start under Edit before approving, or reject the request.':
    'มีชุดอื่นเริ่มในวันที่ {start} อยู่แล้ว จึงไม่ทราบว่าชุดไหนมาก่อน เลือกวันเริ่มอื่นใน แก้ไขก่อนอนุมัติ หรือปฏิเสธคำขอ',
  'The class has this set already.': 'คลาสนี้มีชุดนี้แล้ว',
  'Nothing changes.': 'ไม่มีอะไรเปลี่ยน',
  'The set stays {label}.': 'ชุดนี้ยังเป็น {label}',
  'Its label is {label}.': 'ป้ายของชุดคือ {label}',
  'The class has no set to correct.': 'คลาสนี้ไม่มีชุดเลขให้แก้',
  'The class does not use the wrong set any more.': 'คลาสนี้ไม่ได้ใช้ชุดที่ผิดแล้ว',
  '{code} or its model is retired, so it gets no new set. Restore it first, or reject the request.':
    '{code} หรือรุ่นของคลาสนี้เลิกใช้แล้ว จึงเพิ่มชุดใหม่ไม่ได้ ให้นำกลับมาใช้ก่อน หรือปฏิเสธคำขอ',

  // The decision
  'Your decision': 'การตัดสินของคุณ',
  'What happened': 'เกิดอะไรขึ้น',
  'This unit has a new set': 'เครื่องนี้ใช้เลขชุดใหม่',
  'The recorded ID is wrong': 'เลขที่บันทึกไว้ผิด',
  'The tester chose “{answer}”.': 'ผู้ทดสอบเลือก “{answer}”',
  'The tester chose this. Change it if the record of {code} is wrong: it is then corrected and no new set starts.':
    'ผู้ทดสอบเลือกข้อนี้ ถ้าเลขที่บันทึกไว้ของ {code} ผิด ให้เลือกอีกข้อ ระบบจะแก้เลขที่บันทึกไว้โดยไม่เริ่มชุดใหม่',
  'The tester chose this. Change it if the set of {code} really changed: {after} then starts on {date} and {before} stays as the previous set.':
    'ผู้ทดสอบเลือกข้อนี้ ถ้า {code} เปลี่ยนชุดจริงให้เลือกอีกข้อ ชุดที่มี {after} จะเริ่ม {date} และ {before} เป็นชุดก่อนหน้า',
  'The tester chose this. Change it if the set of {code} really changed: the new set then starts on {date}.':
    'ผู้ทดสอบเลือกข้อนี้ ถ้า {code} เปลี่ยนชุดจริงให้เลือกอีกข้อ ชุดใหม่จะเริ่ม {date}',
  '(required when you reject)': '(ต้องกรอกถ้าปฏิเสธ)',
  'Edit before approving…': 'แก้ไขก่อนอนุมัติ…',
  'Hide the fields': 'ซ่อนช่องแก้ไข',
  'Type a reason': 'ใส่เหตุผล',
  'Tick a class only when its IDs were recorded wrong too. The others keep the record.':
    'เลือกเฉพาะคลาสที่บันทึกเลขผิดเหมือนกัน คลาสอื่นยังใช้ข้อมูลเดิม',
  'Could not check the IDs': 'ตรวจเลขไม่ได้',
  'Could not save the decision': 'บันทึกการตัดสินไม่ได้',
  'Result|request': 'ผลการตัดสิน',
  'What was approved': 'สิ่งที่อนุมัติ',
  'The request asked for Final, but the set is Develop.':
    'คำขอระบุเป็น Final แต่ชุดนี้เป็น Develop',
  'Your decision was not saved': 'การตัดสินของคุณไม่ได้บันทึก',
  'Somebody else ended this request first.': 'มีคนอื่นปิดคำขอนี้ไปก่อนแล้ว',
  'IDs of the new set: {ids}.': 'เลขของชุดใหม่: {ids}',
  'This is corrected: {changes}.': 'สิ่งที่จะแก้: {changes}',
  'The record changed after this request was sent. This is corrected now: {changes}.':
    'ข้อมูลที่บันทึกไว้เปลี่ยนไปหลังจากส่งคำขอนี้ ถ้าอนุมัติตอนนี้จะแก้: {changes}',

  // Classes tab
  'Propose a correction': 'เสนอแก้เลข',
  'Propose a new set': 'เสนอชุดใหม่',
  'Propose IDs': 'เสนอเลข',
  'A request from {run} is waiting.': 'มีคำขอจาก {run} รออนุมัติอยู่',
  'A set from {run} waits': 'มีชุดเลขจาก {run} รออนุมัติ',
  'Requests for {code}': 'คำขอของ {code}',
  'Read in {run}': 'อ่านใน {run}',
  'Read in {run}, approved by {name}': 'อ่านใน {run} อนุมัติโดย {name}',
  'A lead or manager corrects an ID directly, with a reason. A tester proposes a correction, which then waits for approval.':
    'หัวหน้าทีมหรือผู้จัดการแก้เลขที่ผิดได้ทันทีโดยใส่เหตุผล ผู้ทดสอบเสนอแก้เลขแล้วรออนุมัติ',
  'A request for {code} is waiting': 'มีคำขอของ {code} รออนุมัติอยู่',
  '{n} requests for {code} are waiting': 'มีคำขอของ {code} รออนุมัติอยู่ {n} รายการ',
  'TMT asks first, so that the set is not recorded twice. If {run} read the same unit, review that request instead.':
    'TMT ถามก่อน เพื่อไม่ให้บันทึกชุดเดียวกันซ้ำ ถ้า {run} อ่านเลขจากเครื่องเดียวกัน ให้ตรวจคำขอนั้นแทน',

  // Propose
  'Propose a correction: {code}': 'เสนอแก้เลข: {code}',
  'Propose a new set: {code}': 'เสนอชุดใหม่: {code}',
  'Propose IDs: {code}': 'เสนอเลข: {code}',
  'A lead or manager decides. The record does not change until then. Leave an ID empty when it was not read.':
    'หัวหน้าทีมหรือผู้จัดการเป็นผู้ตัดสิน ระหว่างนี้ข้อมูลที่บันทึกไว้ไม่เปลี่ยน เลขที่ไม่ได้อ่านให้เว้นว่างไว้',
  'As read from the unit': 'ที่อ่านจากเครื่อง',
  'The old set becomes the previous set.': 'ชุดเดิมจะเป็นชุดก่อนหน้า',
  'The record is incomplete': 'เลขที่บันทึกไว้ยังไม่ครบ',
  'The missing ID is added to the record.': 'เพิ่มเลขที่ขาดลงในข้อมูลที่บันทึกไว้',
  'Read in run': 'อ่านในรอบ',
  'Project of the run': 'โปรเจกต์ของรอบการทดสอบ',
  'Choose a project': 'เลือกโปรเจกต์',
  'Choose the project first': 'เลือกโปรเจกต์ก่อน',
  'Search projects…': 'ค้นหาโปรเจกต์…',
  'Choose the run': 'เลือกรอบการทดสอบ',
  'Search runs…': 'ค้นหารอบการทดสอบ…',
  'No run found': 'ไม่พบรอบการทดสอบ',
  'Could not load the runs': 'โหลดรอบการทดสอบไม่ได้',
  'Type a note': 'ใส่หมายเหตุ',
  'These are the recorded IDs': 'เลขเหล่านี้ตรงกับที่บันทึกไว้',
  'The class uses or used a set with these IDs': 'คลาสนี้ใช้หรือเคยใช้ชุดที่มีเลขเหล่านี้',
  'Leads and managers of other projects can read this.':
    'หัวหน้าทีมและผู้จัดการของโปรเจกต์อื่นอ่านข้อความนี้ได้',
  'Send for approval': 'ส่งขออนุมัติ',
  'Could not send the request': 'ส่งคำขอไม่ได้',
  'Request for {code} sent for approval.': 'ส่งคำขอของ {code} เพื่อขออนุมัติแล้ว',
  'A request with these IDs waits': 'มีคำขอที่ใช้เลขชุดนี้รออนุมัติอยู่',
  'Nothing was sent.': 'ยังไม่ได้ส่งคำขอ',
  'Open that request': 'เปิดคำขอนั้น',

  // History
  'Correction proposed': 'เสนอแก้เลขที่ผิด',
  'SW/EEPROM set proposed': 'เสนอชุด SW/EEPROM',
  'The note is not shown: it is of another project.': 'ไม่แสดงหมายเหตุ เพราะเป็นของโปรเจกต์อื่น',
  'Request approved': 'อนุมัติคำขอแล้ว',
  'Request rejected': 'ปฏิเสธคำขอแล้ว',
  'Request withdrawn': 'ถอนคำขอแล้ว',

  // Runs of a request
  '{run} was read again; the request goes on for {runs}':
    '{run} อ่านเลขใหม่แล้ว คำขอนี้ยังรออยู่สำหรับ {runs}',
  '{run} was read again': '{run} อ่านเลขใหม่แล้ว',
  'Read again meanwhile': 'อ่านเลขใหม่แล้ว',
  '{run} keeps the ID as it was recorded': '{run} ยังเก็บเลขตามที่บันทึกไว้ในรอบนั้น',
  'The plan of {runs} is completed, so its unit cannot be read again.':
    'แผนของ {runs} เสร็จแล้ว จึงอ่านเลขใหม่ไม่ได้อีก',
  'The plans of {runs} are completed, so their units cannot be read again.':
    'แผนของ {runs} เสร็จแล้ว จึงอ่านเลขใหม่ไม่ได้อีก',
  'The unit of {runs} cannot be read again.': 'เครื่องของ {runs} อ่านเลขใหม่ไม่ได้อีก',
  'The units of {runs} cannot be read again.': 'เครื่องของ {runs} อ่านเลขใหม่ไม่ได้อีก',
  'You can put the IDs right and approve instead.': 'คุณแก้เลขให้ถูกแล้วอนุมัติแทนได้',
  'Somebody else read a unit with these IDs too, so the request stays for that run. Read your own run again instead, or ask a lead or manager to reject it.':
    'มีคนอื่นอ่านเลขชุดนี้ด้วย คำขอจึงต้องอยู่ต่อสำหรับรอบนั้น ให้อ่านเลขใหม่ในรอบของคุณแทน หรือขอให้หัวหน้าทีมหรือผู้จัดการปฏิเสธคำขอ',
  '{runs} is linked to this set and keeps the IDs as read.':
    '{runs} จะผูกกับชุดนี้ และยังเก็บเลขตามที่อ่านไว้',
  '{runs} are linked to this set and keep the IDs as read.':
    '{runs} จะผูกกับชุดนี้ และยังเก็บเลขตามที่อ่านไว้',
  '{runs} keeps {ids} as recorded in the run and shows this correction beside it.':
    '{runs} ยังเก็บ {ids} ตามที่บันทึกไว้ในรอบ และแสดงการแก้นี้ไว้ข้างกัน',
  '{runs} keep {ids} as recorded in the run and show this correction beside it.':
    '{runs} ยังเก็บ {ids} ตามที่บันทึกไว้ในรอบ และแสดงการแก้นี้ไว้ข้างกัน',
  '{runs} is linked to the right set and keeps the IDs as read.':
    '{runs} จะผูกกับชุดที่ถูก และยังเก็บเลขตามที่อ่านไว้',
  '{runs} are linked to the right set and keep the IDs as read.':
    '{runs} จะผูกกับชุดที่ถูก และยังเก็บเลขตามที่อ่านไว้',
  '{runs} stays linked to the recorded set.': '{runs} ยังผูกกับชุดที่บันทึกไว้',
  '{runs} stay linked to the recorded set.': '{runs} ยังผูกกับชุดที่บันทึกไว้',
  '{runs} stays linked to it.': '{runs} ยังผูกกับชุดเดิม',
  '{runs} stay linked to it.': '{runs} ยังผูกกับชุดเดิม',
  'Only the run is linked.': 'จะผูกกับรอบการทดสอบเท่านั้น',
  'Only the runs are linked.': 'จะผูกกับรอบการทดสอบเท่านั้น',
  'Approved by {name}': 'อนุมัติโดย {name}',
  '{n} run tested this set as Final and becomes Develop: {runs}.':
    'มี {n} รอบที่ทดสอบชุดนี้ตอนเป็น Final และจะกลายเป็น Develop: {runs}',
  '{n} runs tested this set as Final and become Develop: {runs}.':
    'มี {n} รอบที่ทดสอบชุดนี้ตอนเป็น Final และจะกลายเป็น Develop: {runs}',
};
