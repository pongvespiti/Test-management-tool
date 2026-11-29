/** Thai wording of the Excel import wizard. */
export const TH_IMPORT: Readonly<Record<string, string>> = {
  'Importing needs the tester role': 'การนำเข้าต้องมีบทบาทผู้ทดสอบ (tester)',
  'You can see what was imported below. Ask a project lead for the tester role to import workbooks yourself.':
    'คุณดูสิ่งที่นำเข้าได้ด้านล่าง ขอบทบาทผู้ทดสอบจากหัวหน้าโปรเจกต์หากต้องการนำเข้าไฟล์เอง',
  'The uploaded file expired': 'ไฟล์ที่อัปโหลดหมดอายุแล้ว',
  'Uploads are kept for 2 hours. Upload the file again to continue.':
    'ไฟล์ที่อัปโหลดเก็บไว้ 2 ชั่วโมง อัปโหลดไฟล์อีกครั้งเพื่อทำต่อ',
  'Upload again': 'อัปโหลดอีกครั้ง',
  'The file could not be read': 'อ่านไฟล์ไม่ได้',
  'The import could not be prepared': 'เตรียมการนำเข้าไม่ได้',
  'Import steps': 'ขั้นตอนการนำเข้า',
  'Start over': 'เริ่มใหม่',
  'Nothing to import with these options.': 'ไม่มีอะไรให้นำเข้าด้วยตัวเลือกเหล่านี้',
  'Select…': 'เลือก…',
  'Nothing found': 'ไม่พบ',
  'Column mapping': 'การจับคู่คอลัมน์',
  'Column in file': 'คอลัมน์ในไฟล์',
  'Import as': 'นำเข้าเป็น',
  '(no header)': '(ไม่มีหัวคอลัมน์)',
  '(empty)': '(ว่าง)',
  'Field name': 'ชื่อฟิลด์',
  'New field of the suite': 'ฟิลด์ใหม่ของชุดทดสอบ',
  'What gets imported': 'สิ่งที่จะถูกนำเข้า',
  'Environment block': 'บล็อกสภาพแวดล้อม',
  'No environment labels (device model, FW version …) were found above row {headerRow}.':
    'ไม่พบป้ายสภาพแวดล้อม (รุ่นอุปกรณ์ เวอร์ชัน FW …) เหนือแถวที่ {headerRow}',
  'Same case code twice in the file': 'รหัสเคสซ้ำกันในไฟล์',
  'Case code already in the suite': 'รหัสเคสมีอยู่แล้วในชุดทดสอบ',
  'Only applies when importing into an existing suite':
    'ใช้เมื่อนำเข้าไปยังชุดทดสอบที่มีอยู่แล้วเท่านั้น',
  'Put the imported cases under': 'วางเคสที่นำเข้าไว้ใต้',
  'Sections from the file are created inside this section': 'หมวดจากไฟล์จะถูกสร้างภายในหมวดนี้',
  'A new suite starts empty: sections come from the file':
    'ชุดทดสอบใหม่เริ่มจากว่าง: หมวดมาจากไฟล์',
  'Save environment labels as the suite’s environment template':
    'บันทึกป้ายสภาพแวดล้อมเป็นแม่แบบสภาพแวดล้อมของชุดทดสอบ',
  'New runs of the suite then ask for these values (device model, FW version …). Labels the suite already has are kept.':
    'รอบทดสอบใหม่ของชุดนี้จะถามค่าเหล่านี้ (รุ่นอุปกรณ์ เวอร์ชัน FW …) ป้ายที่ชุดทดสอบมีอยู่แล้วจะคงไว้',
  'No environment block was found above the table.': 'ไม่พบบล็อกสภาพแวดล้อมเหนือตาราง',
  'The next step is a dry run: nothing is saved until you press Import.':
    'ขั้นต่อไปคือการลองรันก่อน: จะไม่บันทึกอะไรจนกว่าคุณจะกด Import',
  'Check before import · {suiteLabel}': 'ตรวจก่อนนำเข้า · {suiteLabel}',
  'Dry run — nothing is saved yet': 'ลองรัน — ยังไม่ได้บันทึกอะไร',
  'New fields:': 'ฟิลด์ใหม่:',
  'No warnings — the file reads cleanly.': 'ไม่มีคำเตือน — อ่านไฟล์ได้เรียบร้อย',
  'How the cases will look in the library': 'เคสจะแสดงในคลังอย่างไร',
  'No test cases were found with this mapping. Go back and check the header row and the Title / Case code columns.':
    'ไม่พบเทสต์เคสด้วยการจับคู่นี้ ย้อนกลับไปตรวจแถวหัวตารางและคอลัมน์ Title / Case code',
  'Type · priority': 'ชนิด · ความสำคัญ',
  'Recent imports': 'การนำเข้าล่าสุด',
  'Latest {limit} of {count}': 'ล่าสุด {limit} จาก {count}',
  'No imports yet': 'ยังไม่มีการนำเข้า',
  'Imported workbooks are listed here with what they created.':
    'ไฟล์ที่นำเข้าแล้วจะแสดงที่นี่พร้อมสิ่งที่สร้างขึ้น',
  File: 'ไฟล์',
  Into: 'นำเข้าไปที่',
  When: 'เมื่อ',
  'JUnit results': 'ผล JUnit',
  'Import finished': 'นำเข้าเสร็จแล้ว',
  'Open the suite': 'เปิดชุดทดสอบ',
  'Import another file': 'นำเข้าไฟล์อื่น',
  'Row with the column titles': 'แถวที่มีหัวคอลัมน์',
  'Existing or new suite': 'ชุดทดสอบที่มีอยู่หรือสร้างใหม่',
  'Existing suite': 'ชุดทดสอบที่มีอยู่',
  'Upload another file': 'อัปโหลดไฟล์อื่น',
  'The engine picks the most likely test-case sheet': 'ระบบเลือกชีตที่น่าจะเป็นเทสต์เคสให้',
  'Candidates:': 'ตัวเลือก:',
  'Header row candidates': 'แถวหัวตารางที่เป็นไปได้',
  'Row {r}': 'แถวที่ {r}',
  'Import into': 'นำเข้าไปที่',
  'Creating a suite needs the lead role': 'การสร้างชุดทดสอบต้องมีบทบาทหัวหน้าทีม (lead)',
  'Existing cases with the same case code are updated (see options)':
    'เคสที่มีรหัสเคสเดียวกันอยู่แล้วจะถูกอัปเดต (ดูตัวเลือก)',
  'Suite name': 'ชื่อชุดทดสอบ',
  'This project has no suite yet — ask a lead to create one, or to run the import.':
    'โปรเจกต์นี้ยังไม่มีชุดทดสอบ — ขอให้หัวหน้าทีมสร้างชุดทดสอบ หรือนำเข้าให้',
  'No known layout': 'ไม่รู้จักรูปแบบตาราง',
  'Drop the Excel workbook here, or click to choose it':
    'วางไฟล์ Excel ที่นี่ หรือคลิกเพื่อเลือกไฟล์',
  '.xlsx or .csv, up to {MAX_MB} MB. The team’s layouts (Unit operation, Adapter, Modbus system/function) are recognised automatically; any other table can be mapped by hand.':
    '.xlsx หรือ .csv ขนาดไม่เกิน {MAX_MB} MB รูปแบบของทีม (Unit operation, Adapter, Modbus system/function) ระบบรู้จักเอง ส่วนตารางอื่นจับคู่คอลัมน์เองได้',
  'Upload progress': 'ความคืบหน้าการอัปโหลด',
};
