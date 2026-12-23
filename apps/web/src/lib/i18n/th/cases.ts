/** Thai wording of the test case library (cases, sections, reviews, shared step picker) and attachments. */
export const TH_CASES: Readonly<Record<string, string>> = {
  // Bulk actions
  'Target section': 'หมวดปลายทาง',
  'Search sections…': 'ค้นหาหมวด…',
  'Move {count}': 'ย้าย {count} เคส',
  'Ready needs a lead’s approval: use Review → Submit for review.':
    'สถานะ Ready ต้องให้หัวหน้าทีมอนุมัติ: ใช้ Review → Submit for review',
  'Add tags…': 'เพิ่มแท็ก…',
  'Remove tags…': 'เอาแท็กออก…',
  'Submit for review…': 'ส่งรีวิว…',
  'Added to every selected case (a case keeps at most 30 tags)':
    'เพิ่มให้ทุกเคสที่เลือก (หนึ่งเคสมีแท็กได้สูงสุด 30 แท็ก)',
  'Removed from every selected case that has them': 'เอาออกจากทุกเคสที่เลือกที่มีแท็กนั้น',
  'Add tags': 'เพิ่มแท็ก',
  'Remove tags': 'เอาแท็กออก',
  'Draft and Ready cases go to the review queue; cases already in review or deprecated are skipped.':
    'เคสสถานะ Draft และ Ready จะเข้าคิวรีวิว เคสที่อยู่ระหว่างรีวิวหรือเลิกใช้แล้วจะถูกข้าม',
  'Submit for review': 'ส่งรีวิว',
  // Case detail
  'Reference pictures': 'รูปอ้างอิง',
  'Pictures added here appear as reference pictures when the case is run.':
    'รูปที่เพิ่มที่นี่จะแสดงเป็นรูปอ้างอิงเมื่อรันเคสนี้',
  'Drop pictures here or click to choose': 'ลากรูปมาวางที่นี่ หรือคลิกเพื่อเลือก',
  'No pictures yet.': 'ยังไม่มีรูป',
  'No comments yet': 'ยังไม่มีความคิดเห็น',
  'Discuss the case here. Review notes also appear in this thread.':
    'คุยเรื่องเคสนี้ที่นี่ บันทึกจากการรีวิวจะแสดงในเธรดนี้ด้วย',
  'New comment': 'ความคิดเห็นใหม่',
  'Write a comment…': 'เขียนความคิดเห็น…',
  'Ctrl + Enter to post': 'กด Ctrl + Enter เพื่อส่ง',
  'Close case details': 'ปิดรายละเอียดเคส',
  Clone: 'ทำสำเนา',
  History: 'ประวัติ',
  'Summary group': 'กลุ่มในตารางสรุป',
  'Another person saved this case while you were editing. Load their version to continue (copy your text first if you need it), or cancel.':
    'มีคนอื่นบันทึกเคสนี้ระหว่างที่คุณแก้ไข โหลดเวอร์ชันของเขาเพื่อทำต่อ (คัดลอกข้อความของคุณไว้ก่อนถ้าต้องการ) หรือยกเลิก',
  'Case code': 'รหัสเคส',
  'Your own number, e.g. 3-2-1': 'เลขของคุณเอง เช่น 3-2-1',
  'This project reviews test cases: save the case as Draft, then use “Submit for review”. A lead’s approval makes it Ready.':
    'โปรเจกต์นี้มีการรีวิวเทสต์เคส: บันทึกเคสเป็น Draft แล้วกด “Submit for review” เมื่อหัวหน้าทีมอนุมัติจะเป็น Ready',
  'Enter or comma adds a tag': 'กด Enter หรือเครื่องหมายจุลภาคเพื่อเพิ่มแท็ก',
  min: 'นาที',
  'In minutes': 'หน่วยเป็นนาที',
  'Requirement ids, Jira keys, spec': 'รหัสข้อกำหนด คีย์ Jira สเปก',
  'Test steps': 'ขั้นตอนทดสอบ',
  'Procedure and expected result as free text (like the Excel sheets).':
    'ขั้นตอนและผลที่คาดหวังเป็นข้อความอิสระ (เหมือนชีต Excel)',
  'Numbered steps, each with its own expected result; testers record a result per step.':
    'ขั้นตอนมีเลขกำกับ แต่ละขั้นมีผลที่คาดหวังของตัวเอง Tester บันทึกผลทีละขั้น',
  'This case has its procedure as text. Numbered lines (“1.” or “1)”) can become steps; expected-result lines go to the step with the same number. The text version stays with the case.':
    'เคสนี้เขียนขั้นตอนเป็นข้อความ บรรทัดที่มีเลขกำกับ (“1.” หรือ “1)”) แปลงเป็นขั้นตอนได้ บรรทัดผลที่คาดหวังจะไปอยู่ที่ขั้นที่มีเลขเดียวกัน ข้อความเดิมยังเก็บไว้กับเคส',
  'Convert numbered lines to steps': 'แปลงบรรทัดที่มีเลขเป็นขั้นตอน',
  'Start with empty steps': 'เริ่มด้วยขั้นตอนว่าง',
  'This case also has steps. You can replace the procedure and expected result below with the steps written as numbered lines.':
    'เคสนี้มีขั้นตอนอยู่ด้วย คุณแทนที่ขั้นตอนและผลที่คาดหวังด้านล่างด้วยขั้นตอนที่เขียนเป็นบรรทัดมีเลขได้',
  'This case has steps. Write them into the procedure and expected result as numbered lines?':
    'เคสนี้มีขั้นตอน ต้องการเขียนลงในช่องขั้นตอนและผลที่คาดหวังเป็นบรรทัดมีเลขหรือไม่',
  'Replace the text with the steps': 'แทนที่ข้อความด้วยขั้นตอน',
  'Fill procedure and expected result from the steps': 'เติมขั้นตอนและผลที่คาดหวังจากขั้นตอนที่มี',
  'Keep the text as it is': 'คงข้อความไว้ตามเดิม',
  'Saving moves this case back to Draft for review':
    'การบันทึกจะย้ายเคสนี้กลับเป็น Draft เพื่อรีวิว',
  'The case is Ready and its content changed. A lead approves it again after you submit it for review.':
    'เคสเป็น Ready และเนื้อหาเปลี่ยน หัวหน้าทีมจะอนุมัติอีกครั้งหลังจากคุณส่งรีวิว',
  'Create case': 'สร้างเคส',
  'Insert shared steps': 'ใส่ขั้นตอนที่ใช้ร่วมกัน',
  // History
  'No history recorded.': 'ไม่มีประวัติที่บันทึกไว้',
  Versions: 'เวอร์ชัน',
  'Oldest stored version': 'เวอร์ชันเก่าที่สุดที่เก็บไว้',
  'No visible field changes': 'ไม่มีการเปลี่ยนฟิลด์ที่มองเห็น',
  'Hide details': 'ซ่อนรายละเอียด',
  'Show details': 'แสดงรายละเอียด',
  Field: 'ฟิลด์',
  Before: 'ก่อน',
  After: 'หลัง',
  // List
  'Loading test cases…': 'กำลังโหลดเทสต์เคส…',
  'No test cases match': 'ไม่มีเทสต์เคสที่ตรงกัน',
  'No test cases here yet': 'ยังไม่มีเทสต์เคสที่นี่',
  'Change the search or filters.': 'ลองเปลี่ยนคำค้นหาหรือตัวกรอง',
  'Create a case, pick another section, or import the suite from Excel.':
    'สร้างเคส เลือกหมวดอื่น หรือนำเข้าชุดทดสอบจาก Excel',
  'Not run yet': 'ยังไม่เคยทดสอบ',
  'Results appear here once this case is part of a test run.':
    'ผลจะแสดงที่นี่เมื่อเคสนี้อยู่ในรอบทดสอบ',
  'Select all cases on this page': 'เลือกทุกเคสในหน้านี้',
  'Pri.': 'ลำดับ',
  'Search this suite: id, code, title, steps…': 'ค้นหาในชุดนี้: id รหัส ชื่อ ขั้นตอน…',
  'Search cases in this suite': 'ค้นหาเคสในชุดนี้',
  'Filter by type': 'กรองตามชนิด',
  'All types': 'ทุกชนิด',
  'Filter by priority': 'กรองตามความสำคัญ',
  'All priorities': 'ทุกระดับความสำคัญ',
  'All tags': 'ทุกแท็ก',
  'Search tags…': 'ค้นหาแท็ก…',
  'New case': 'เคสใหม่',
  'No test suites yet': 'ยังไม่มีชุดทดสอบ',
  'Import an Excel workbook to create a suite with its cases, or create an empty suite first.':
    'นำเข้าไฟล์ Excel เพื่อสร้างชุดทดสอบพร้อมเคส หรือสร้างชุดทดสอบเปล่าก่อน',
  'Create a suite': 'สร้างชุดทดสอบ',
  // Review
  'Waiting for': 'รอ',
  'Approved by': 'อนุมัติโดย',
  'Last reviewed by': 'รีวิวล่าสุดโดย',
  'Submitted by': 'ส่งรีวิวโดย',
  'Deprecated cases are not reviewed.': 'เคสที่เลิกใช้แล้วไม่ต้องรีวิว',
  'Ready without a review.': 'เป็น Ready โดยไม่ผ่านการรีวิว',
  'Not reviewed yet. A lead’s approval makes the case Ready.':
    'ยังไม่ได้รีวิว เมื่อหัวหน้าทีมอนุมัติ เคสจะเป็น Ready',
  'Not reviewed yet.': 'ยังไม่ได้รีวิว',
  'Request changes': 'ขอให้แก้ไข',
  'Submit for review again': 'ส่งรีวิวอีกครั้ง',
  'Optional — any lead can review when nobody is chosen':
    'ไม่บังคับ — ถ้าไม่เลือก หัวหน้าทีมคนใดก็รีวิวได้',
  'Note for the reviewer': 'หมายเหตุถึงผู้รีวิว',
  'What changed, what to look at…': 'อะไรเปลี่ยน ควรดูตรงไหน…',
  'What needs to change?': 'ต้องแก้อะไร',
  'Optional — added to the case’s comments': 'ไม่บังคับ — จะเพิ่มในความคิดเห็นของเคส',
  'Required — the author sees it in the case’s comments':
    'จำเป็น — ผู้เขียนเคสจะเห็นในความคิดเห็นของเคส',
  // Sections
  'Optional, e.g. 3.2 or A-01': 'ไม่บังคับ เช่น 3.2 หรือ A-01',
  'Parent section': 'หมวดแม่',
  'Create section': 'สร้างหมวด',
  'Edit section': 'แก้ไขหมวด',
  'New section': 'หมวดใหม่',
  'Add sub-section': 'เพิ่มหมวดย่อย',
  'Rename or move': 'เปลี่ยนชื่อหรือย้าย',
  'Delete section': 'ลบหมวด',
  'Resize the suite and section box': 'ปรับความกว้างกล่องชุดทดสอบและหมวด',
  'Drag to resize, double-click for the default width':
    'ลากเพื่อปรับขนาด ดับเบิลคลิกเพื่อกลับเป็นความกว้างเริ่มต้น',
  'Search suites…': 'ค้นหาชุดทดสอบ…',
  'Width of column {name}': 'ความกว้างของคอลัมน์ {name}',
  'Drag to change the width, double-click for automatic':
    'ลากเพื่อปรับความกว้าง ดับเบิลคลิกเพื่อกลับเป็นอัตโนมัติ',
  'Remove all': 'เอาออกทั้งหมด',
  // Shared steps in a case
  'Shared steps are reusable step sets such as “Log in to the app” or “Pair the adapter”. Create them once, then insert them into any case.':
    'ขั้นตอนที่ใช้ร่วมกันคือชุดขั้นตอนที่ใช้ซ้ำได้ เช่น “เข้าสู่ระบบแอป” หรือ “จับคู่อะแดปเตอร์” สร้างครั้งเดียวแล้วใส่ในเคสไหนก็ได้',
  'Open the Shared steps page': 'เปิดหน้าขั้นตอนที่ใช้ร่วมกัน',
  'In this case': 'ในเคสนี้',
  'Pick a shared step to see its steps.': 'เลือกชุดขั้นตอนเพื่อดูขั้นตอนในชุด',
  'The case refers to the shared steps: later edits of the shared steps apply to this case too.':
    'เคสอ้างอิงถึงขั้นตอนที่ใช้ร่วมกัน เมื่อแก้ชุดขั้นตอนภายหลัง เคสนี้จะเปลี่ยนตามด้วย',
  'Search by name or step text': 'ค้นหาจากชื่อหรือข้อความในขั้นตอน',
  'Add step': 'เพิ่มขั้นตอน',
  'Insert shared steps…': 'ใส่ขั้นตอนที่ใช้ร่วมกัน…',
  'At most {maxSteps} steps.': 'มีได้สูงสุด {maxSteps} ขั้นตอน',
  'This shared step was deleted, so it adds no steps. Remove it from the case.':
    'ชุดขั้นตอนนี้ถูกลบแล้วจึงไม่มีขั้นตอน ให้เอาออกจากเคส',
  'Shared steps page': 'หน้าขั้นตอนที่ใช้ร่วมกัน',
  // Attachments and pictures
  'Draw on the picture': 'วาดบนรูป',
  'Point at the spot: a box, an arrow, a highlight or a short note.':
    'ชี้จุดที่ต้องการ ด้วยกรอบ ลูกศร ไฮไลต์ หรือข้อความสั้นๆ',
  'Drawing tool': 'เครื่องมือวาด',
  Box: 'กรอบ',
  Arrow: 'ลูกศร',
  Pen: 'ปากกา',
  Highlighter: 'ไฮไลต์',
  Text: 'ข้อความ',
  Undo: 'ย้อนกลับ',
  'Picture to draw on': 'รูปที่จะวาดทับ',
  'Use this picture': 'ใช้รูปนี้',
  'No files attached.': 'ไม่มีไฟล์แนบ',
  'Add a comment': 'เพิ่มความคิดเห็น',
  'Add a comment… (Ctrl+Enter to send)': 'เพิ่มความคิดเห็น… (Ctrl+Enter เพื่อส่ง)',
  'Assign owner': 'มอบหมายเจ้าของ',
  'Assign owner to {count}': 'มอบหมายเจ้าของให้ {count}',
  'The owner answers for the case. “Clear owner” leaves the cases without one.':
    'เจ้าของรับผิดชอบเคสนี้ “ล้างเจ้าของ” จะทำให้เคสไม่มีเจ้าของ',
  'Clear owner': 'ล้างเจ้าของ',
  Mine: 'ของฉัน',
  'Show the whole suite': 'แสดงทั้งชุดทดสอบ',
};
