/** Thai wording of what was already tested on a unit: Compare SW/EEPROM and the runs of a model. */
export const TH_CATALOG_TESTS: Readonly<Record<string, string>> = {
  // Compare SW/EEPROM
  'Look up which units share an SW number and what was already tested.':
    'ดูว่าเครื่องใดใช้เลข SW เดียวกัน และทดสอบอะไรไปแล้ว',
  'Tested before': 'เคยทดสอบแล้ว',
  'Tested on': 'วันที่ทดสอบ',
  'App and suite': 'แอปและชุดทดสอบ',
  'Not tested yet|unit': 'ยังไม่เคยทดสอบ',
  'Earlier tests could not be read': 'อ่านการทดสอบก่อนหน้าไม่ได้',
  'The earlier tests could not be read.': 'อ่านการทดสอบก่อนหน้าไม่ได้',
  'The earlier tests may be out of date.': 'การทดสอบก่อนหน้าอาจไม่ใช่ข้อมูลล่าสุด',
  'Previous set: {run}, {date}': 'ชุดก่อนหน้า: {run} {date}',
  'Show the newest only': 'แสดงเฉพาะรอบล่าสุด',
  'of {code}|runs': 'ของ {code}',
  'SW indoor waiting for approval': 'SW คอยล์เย็นที่รออนุมัติ',
  '1 waits for approval|unit': 'รออนุมัติ 1 เครื่อง',
  '{n} wait for approval|units': 'รออนุมัติ {n} เครื่อง',
  '(IDs from {runs} wait for approval)': '(เลขจาก {runs} รออนุมัติ)',

  // What the cases of a run say
  '{n} NG|cases': 'NG {n} เคส',
  'Test in progress': 'กำลังทดสอบ',
  '1 case without a result': 'ไม่มีผล 1 เคส',
  '{n} cases without a result': 'ไม่มีผล {n} เคส',
  '1 case N/T': 'N/T 1 เคส',
  '{n} cases N/T': 'N/T {n} เคส',
  '{n} OK with condition|cases': 'OK แบบมีเงื่อนไข {n} เคส',
  'All cases OK or N/A': 'ทุกเคส OK หรือ N/A',
  'Tested as Develop': 'ทดสอบเป็น Develop',
  'No test date': 'ไม่มีวันที่ทดสอบ',
  'No app version': 'ไม่มีเวอร์ชันแอป',
  '{version} test build': '{version} บิลด์ทดสอบ',

  // The page of a model
  'Source and runs': 'ที่มาและรอบการทดสอบ',
  'Tested in {runs}': 'ทดสอบใน {runs}',
  'Used in {runs}|model': 'ใช้ใน {runs}',
  'Used in 1 run': 'ใช้ใน 1 รอบการทดสอบ',
  'Used in {n} runs': 'ใช้ใน {n} รอบการทดสอบ',
  'Runs of {model}': 'รอบการทดสอบของ {model}',
  'Every run that names a class of this model, tested or not.':
    'ทุกรอบที่ระบุคลาสของรุ่นนี้ ไม่ว่าทดสอบแล้วหรือยัง',
  'Search run, class or plan': 'ค้นหารอบ คลาส หรือแผน',
  'Search run, class or plan…': 'ค้นหารอบ คลาส หรือแผน…',
  'No runs match': 'ไม่มีรอบที่ตรงกับคำค้นหา',
  'Tested on {date}': 'ทดสอบเมื่อ {date}',
  '{name} is used in {runs}. Retire it instead.': '{name} ใช้อยู่ใน {runs} ให้เลิกใช้แทนการลบ',
};
