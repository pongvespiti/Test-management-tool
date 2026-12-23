/**
 * Thai wording of Compare SW/EEPROM: units by indoor SW number and how they differ. The words of a comparison are in
 * `catalog-compare-functions.ts`.
 */
export const TH_CATALOG_COMPARE_UNITS: Readonly<Record<string, string>> = {
  'Compare SW/EEPROM': 'เทียบ SW/EEPROM',
  'Compare functions of {id}': 'เทียบฟังก์ชันของ {id}',
  'Look up which units share an indoor SW number and how they differ.':
    'ดูว่าเครื่องใดใช้เลข SW คอยล์เย็นเดียวกัน และต่างกันตรงไหน',

  // Search, quick views and what they found
  'Find a class or SW': 'ค้นหาคลาสหรือเลข SW',
  'Find a class or SW…': 'ค้นหาคลาสหรือเลข SW…',
  'Shares its SW number': 'มีเครื่องอื่นใช้เลขเดียวกัน',
  '{n} chosen|models': 'เลือก {n} รุ่น',
  '{units} in 1 indoor SW number. In each group the other units are compared with the first one.':
    '{units} ใช้ SW คอยล์เย็น 1 เลข ในแต่ละกลุ่มเทียบกับเครื่องแรก',
  '{units} in {n} indoor SW numbers. In each group the other units are compared with the first one.':
    '{units} ใช้ SW คอยล์เย็น {n} เลข ในแต่ละกลุ่มเทียบกับเครื่องแรก',
  '{units} not in a group, no indoor SW number': '{units} จัดกลุ่มไม่ได้ ยังไม่มีเลข SW คอยล์เย็น',
  'Units without an indoor SW number': 'เครื่องที่ยังไม่มีเลข SW คอยล์เย็น',
  'No units with an indoor SW number match': 'ไม่มีเครื่องที่มีเลข SW คอยล์เย็นตรงกับตัวกรอง',
  'No units with an indoor SW number yet': 'ยังไม่มีเครื่องที่มีเลข SW คอยล์เย็น',
  'A lead or manager records the IDs on the page of the model.':
    'หัวหน้าทีมหรือผู้จัดการบันทึกเลขได้ที่หน้ารุ่น',

  // The table
  'Unit|compare': 'เครื่อง',
  'Set|ids': 'ชุดเลข',
  '{n} of {units} shown': 'แสดง {n} จาก {units}',
  'Compared with|unit': 'เทียบกับเครื่องนี้',
  'Functions, app and remote: {counts}': 'ฟังก์ชัน ผ่านแอปและรีโมต: {counts}',
  '{n} cannot be compared': 'เทียบไม่ได้ {n}',
  '{a}, {b}|counts': '{a} {b}',
};
