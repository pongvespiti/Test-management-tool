/** Change to Final, the change points of an SW/EEPROM set, and Back to Develop. */
export const TH_CATALOG_CHANGE_POINTS: Readonly<Record<string, string>> = {
  // Menu of a class and the opened row
  'Change to Final': 'เปลี่ยนเป็น Final',
  'Edit change points': 'แก้จุดเปลี่ยน',
  'Back to Develop…': 'กลับเป็น Develop…',
  'Needs a reason. Change points are withdrawn.': 'ต้องกรอกเหตุผล และถอนจุดเปลี่ยน',
  'Final since {date}, same IDs.': 'เป็น Final ตั้งแต่ {date} เลขชุดเดิม',
  '1 change point: {again} to test again, {none} without a new test.':
    'จุดเปลี่ยน 1 จุด: ต้องทดสอบใหม่ {again} ไม่ต้องทดสอบใหม่ {none}',
  '{n} change points: {again} to test again, {none} without a new test.':
    'จุดเปลี่ยน {n} จุด: ต้องทดสอบใหม่ {again} ไม่ต้องทดสอบใหม่ {none}',
  'Nothing changed in the unit.': 'ไม่มีอะไรในเครื่องเปลี่ยน',
  'Show change points': 'ดูจุดเปลี่ยน',
  'Hide change points': 'ซ่อนจุดเปลี่ยน',
  'Show change points: {code}': 'ดูจุดเปลี่ยน: {code}',
  'Hide change points: {code}': 'ซ่อนจุดเปลี่ยน: {code}',
  'Functions: {names}': 'ฟังก์ชัน: {names}',
  'Reason: {reason}': 'เหตุผล: {reason}',
  'Reviewed by {name} on {date}': '{name} ตรวจเมื่อ {date}',

  // Decisions and functions
  'SW/EEPROM set': 'ชุด SW/EEPROM',
  'The text has a character that cannot be saved': 'ข้อความมีอักขระที่บันทึกไม่ได้',
  'Test again': 'ต้องทดสอบใหม่',
  'No new test': 'ไม่ต้องทดสอบใหม่',
  'App|path': 'แอป',
  'Remote|path': 'รีโมต',
  '{name} via app and remote': '{name} ผ่านแอปและรีโมต',
  'No function': 'ไม่เกี่ยวกับฟังก์ชัน',
  'None|functions': 'ไม่มี',

  // Dialog: title and who uses the set
  'Change {name} to Final': 'เปลี่ยน {name} เป็น Final',
  'Change a previous set of {code} to Final': 'เปลี่ยนชุดก่อนหน้าของ {code} เป็น Final',
  'Edit change points: {name}': 'แก้จุดเปลี่ยน: {name}',
  'changes to': 'เปลี่ยนเป็น',
  'This set is used by {code} only.': 'ชุดนี้ใช้กับ {code} คลาสเดียว',
  'This set is used by {classes}. The change is for all of them.':
    'ชุดนี้ใช้กับ {classes} การเปลี่ยนมีผลกับทุกคลาส',
  'Classes that use this set': 'คลาสที่ใช้ชุดนี้',
  'No class uses this set now.': 'ตอนนี้ไม่มีคลาสที่ใช้ชุดนี้',
  'Used before by {codes}.': 'เคยใช้ใน {codes}',
  'What changed in the unit while it was Develop?':
    'ระหว่างที่เป็น Develop มีอะไรในเครื่องเปลี่ยนบ้าง',
  'What changed in the unit while the set was Develop.':
    'สิ่งที่เปลี่ยนในเครื่องระหว่างที่ชุดนี้เป็น Develop',

  // Dialog: the points
  'Change point {n}': 'จุดเปลี่ยน {n}',
  'Remove change point {n}': 'ลบจุดเปลี่ยน {n}',
  'What changed': 'สิ่งที่เปลี่ยน',
  'Functions it touches': 'ฟังก์ชันที่เกี่ยวข้อง',
  'App, Remote or both': 'แอป รีโมต หรือทั้งสอง',
  'Test it again?': 'ต้องทดสอบอีกไหม',
  'Add|functions': 'เพิ่ม',
  'Add functions to change point {n}': 'เพิ่มฟังก์ชันในจุดเปลี่ยน {n}',
  'Take out {name}': 'เอา {name} ออก',
  'No longer in the list': 'ไม่มีในรายการแล้ว',
  'All functions': 'ทุกฟังก์ชัน',
  'Is it a new mode?': 'ถ้าเป็นโหมดใหม่',
  'Add change point': 'เพิ่มจุดเปลี่ยน',
  'Nothing changed in the unit': 'ไม่มีอะไรในเครื่องเปลี่ยน',
  'At most {n} change points': 'ใส่จุดเปลี่ยนได้ไม่เกิน {n} จุด',
  'Reason for the edit': 'เหตุผลที่แก้',
  'After you save': 'เมื่อบันทึกแล้ว',
  'To be tested again via app: {names}.': 'ต้องทดสอบใหม่ผ่านแอป: {names}',
  'To be tested again via remote: {names}.': 'ต้องทดสอบใหม่ผ่านรีโมต: {names}',
  'Nothing has to be tested again.': 'ไม่มีอะไรต้องทดสอบใหม่',
  'The four IDs, the start date and the spec stay as they are.':
    'เลขทั้ง 4 วันที่เริ่มใช้ และสเปคคงเดิม',
  'Save change points': 'บันทึกจุดเปลี่ยน',

  // Dialog: what is missing
  'Add a change point or tick that nothing changed':
    'เพิ่มจุดเปลี่ยน หรือเลือกว่าไม่มีอะไรในเครื่องเปลี่ยน',
  'Change point {n} still needs: {fields}': 'จุดเปลี่ยน {n} ยังขาด: {fields}',
  'Change point {n}: take out {name}, it is no longer in the list':
    'จุดเปลี่ยน {n}: เอา {name} ออก เพราะไม่มีในรายการแล้ว',
  'Change point {n}: take out {name}, it is retired':
    'จุดเปลี่ยน {n}: เอา {name} ออก เพราะเลิกใช้แล้ว',
  'Change point {n}: the text has a character that cannot be saved':
    'จุดเปลี่ยน {n}: ข้อความมีอักขระที่บันทึกไม่ได้',
  'Nothing is different from what is saved': 'ยังไม่มีอะไรต่างจากที่บันทึกไว้',
  'Write the reason for the edit': 'กรอกเหตุผลที่แก้',

  // Dialog: closing, saving and other people
  'The change points you typed are not saved and will be lost.':
    'จุดเปลี่ยนที่กรอกไว้ยังไม่ได้บันทึกและจะหายไป',
  '{name} changed to Final.': 'เปลี่ยน {name} เป็น Final แล้ว',
  'Change points saved.': 'บันทึกจุดเปลี่ยนแล้ว',
  'Could not load the functions': 'โหลดรายการฟังก์ชันไม่สำเร็จ',
  'Could not save the change points': 'บันทึกจุดเปลี่ยนไม่สำเร็จ',
  'A function you added was retired meanwhile. Take it out.':
    'ฟังก์ชันที่เพิ่มเพิ่งถูกเลิกใช้ ให้เอาออก',
  'The set is Final now': 'ชุดนี้เป็น Final แล้ว',
  'Somebody else changed it first. Your change points stand after theirs. Check the list, write the reason for the edit and save. Nothing of yours is saved yet.':
    'มีคนอื่นเปลี่ยนไปก่อน จุดเปลี่ยนของคุณอยู่ต่อจากของเขา ตรวจรายการ กรอกเหตุผลที่แก้ แล้วบันทึก ของคุณยังไม่ได้บันทึก',
  'The set is Develop again': 'ชุดนี้กลับเป็น Develop แล้ว',
  'Your change points are still here. Check the list, then change the set to Final. Nothing is saved yet.':
    'จุดเปลี่ยนของคุณยังอยู่ ตรวจรายการ แล้วเปลี่ยนชุดเป็น Final ยังไม่ได้บันทึก',
  'The classes that use this set changed': 'คลาสที่ใช้ชุดนี้เปลี่ยนไป',
  'Your decision is for all classes named above. Check them and press the button again. Nothing is saved yet.':
    'การตัดสินมีผลกับทุกคลาสที่แสดงด้านบน ตรวจแล้วกดปุ่มอีกครั้ง ยังไม่ได้บันทึก',
  'There are change points now': 'ตอนนี้มีจุดเปลี่ยนแล้ว',
  'You ticked that nothing changed, but somebody else added change points. Check the list and save again. Nothing is saved yet.':
    'คุณเลือกว่าไม่มีอะไรเปลี่ยน แต่มีคนอื่นเพิ่มจุดเปลี่ยน ตรวจรายการแล้วบันทึกอีกครั้ง ยังไม่ได้บันทึก',
  'Its change points were not reviewed, so there is no list to add yours to. Your change points are still here. Copy what you need, then change the set back to Develop first.':
    'ชุดนี้ยังไม่ได้ตรวจจุดเปลี่ยน จึงไม่มีรายการให้เพิ่ม จุดเปลี่ยนของคุณยังอยู่ คัดลอกส่วนที่ต้องการ แล้วเปลี่ยนชุดกลับเป็น Develop ก่อน',
  'This cannot be done with the set any more. Close this and look at it again.':
    'ทำรายการนี้กับชุดนี้ไม่ได้แล้ว ปิดหน้าต่างนี้แล้วดูข้อมูลอีกครั้ง',
  'The IDs of this set were corrected': 'เลขของชุดนี้ถูกแก้แล้ว',
  'No class has this set any more, so nothing can be saved in it. Your change points are still here. Copy what you need, then close this and open the class again.':
    'ไม่มีคลาสที่ใช้ชุดนี้แล้ว จึงบันทึกไม่ได้ จุดเปลี่ยนของคุณยังอยู่ คัดลอกส่วนที่ต้องการ แล้วปิดหน้าต่างนี้และเปิดคลาสอีกครั้ง',
  'No class has this set any more. Close this and open the class again.':
    'ไม่มีคลาสที่ใช้ชุดนี้แล้ว ปิดหน้าต่างนี้และเปิดคลาสอีกครั้ง',
  'New point': 'จุดใหม่',
  'Changed point': 'จุดที่แก้',
  'Withdrawn point': 'จุดที่ถอน',
  'Change points': 'จุดเปลี่ยน',
  'No class': 'ไม่มีคลาส',

  // Back to Develop
  'Back to Develop': 'กลับเป็น Develop',
  'Back to Develop: {name}': 'กลับเป็น Develop: {name}',
  'The change points are withdrawn and stay readable in History. The next change to Final starts with an empty list.':
    'จุดเปลี่ยนจะถูกถอนแต่ยังอ่านได้ในประวัติ การเปลี่ยนเป็น Final ครั้งต่อไปเริ่มจากรายการว่าง',
  '{name} is Develop again.': '{name} กลับเป็น Develop แล้ว',
  'Could not change the set back to Develop': 'เปลี่ยนชุดกลับเป็น Develop ไม่สำเร็จ',
  'The set is Develop already': 'ชุดนี้เป็น Develop อยู่แล้ว',
  'Somebody else changed it back. Nothing more has to be done.':
    'มีคนอื่นเปลี่ยนกลับแล้ว ไม่ต้องทำอะไรเพิ่ม',

  // Notes in the dialogs that record and correct a set
  'To make it Final, use Change to Final in the menu of a class that uses the set.':
    'ถ้าจะให้เป็น Final ให้ใช้ “เปลี่ยนเป็น Final” ในเมนูของคลาสที่ใช้ชุดนี้',
  'To make it Develop, use Back to Develop in the menu of a class that uses the set.':
    'ถ้าจะให้เป็น Develop ให้ใช้ “กลับเป็น Develop” ในเมนูของคลาสที่ใช้ชุดนี้',
  'A correction does not change the label. For that, use Change to Final in the menu of the class.':
    'การแก้เลขไม่เปลี่ยนป้าย ถ้าจะเปลี่ยนป้ายให้ใช้ “เปลี่ยนเป็น Final” ในเมนูของคลาส',
  'A correction does not change the label. For that, use Back to Develop in the menu of the class.':
    'การแก้เลขไม่เปลี่ยนป้าย ถ้าจะเปลี่ยนป้ายให้ใช้ “กลับเป็น Develop” ในเมนูของคลาส',
  'The reviewed change points go with the right IDs. If a set with the right IDs exists already, it keeps its own label and change points, and these are not added to it.':
    'จุดเปลี่ยนที่ตรวจแล้วจะไปกับเลขที่ถูกต้อง ถ้ามีชุดที่ใช้เลขนั้นอยู่แล้ว ชุดนั้นจะคงป้ายและจุดเปลี่ยนของตัวเอง ไม่รวมจุดเปลี่ยนเหล่านี้',

  // History
  'Change point': 'จุดเปลี่ยน',
  'Changed to Final, same IDs': 'เปลี่ยนเป็น Final เลขชุดเดิม',
  'Change points edited': 'แก้จุดเปลี่ยน',
  'Changed back to Develop': 'เปลี่ยนกลับเป็น Develop',
  'Changed back to Develop, change points withdrawn': 'เปลี่ยนกลับเป็น Develop และถอนจุดเปลี่ยน',
  'Set recorded again as new, old change points withdrawn':
    'บันทึกชุดนี้ใหม่เป็นรายการใหม่ และถอนจุดเปลี่ยนเดิม',
  'Set recorded again as new, old review dropped':
    'บันทึกชุดนี้ใหม่เป็นรายการใหม่ ผลการตรวจจุดเปลี่ยนเดิมถูกยกเลิก',
  'Set recorded again as new, old label dropped':
    'บันทึกชุดนี้ใหม่เป็นรายการใหม่ ป้ายเดิมถูกยกเลิก',
  'Set used again, old {label} label dropped': 'นำชุดนี้กลับมาใช้ ป้าย {label} เดิมถูกยกเลิก',
  'Set used again, old {label} label and review dropped':
    'นำชุดนี้กลับมาใช้ ป้าย {label} และผลการตรวจจุดเปลี่ยนเดิมถูกยกเลิก',
  'Set used again, old {label} label and change points dropped':
    'นำชุดนี้กลับมาใช้ ป้าย {label} และจุดเปลี่ยนเดิมถูกยกเลิก',
  '1 other point did not change': 'อีก 1 จุดไม่เปลี่ยน',
  '{n} other points did not change': 'อีก {n} จุดไม่เปลี่ยน',
};
