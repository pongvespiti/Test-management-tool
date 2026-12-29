import { TH_API_ERRORS, TH_API_THINGS } from './th/api-errors';

/** Messages of the API built from a name: the pattern, and the Thai sentence made from the name. */
const NAMED: readonly [RegExp, (name: string, second: string) => string][] = [
  [
    /^Steps? (.+) (?:is|are) NG: write what was different before saving$/,
    (n) => `ขั้นตอนที่ ${n} เป็น NG: เขียนสิ่งที่ต่างไปก่อนบันทึก`,
  ],
  [/^The run case has no step (\d+)$/, (n) => `เคสในรอบนี้ไม่มีขั้นตอนที่ ${n}`],
  [
    /^The stored file (.+) is missing and cannot be copied$/,
    (n) => `ไฟล์ ${n} ที่เก็บไว้หายไปและคัดลอกไม่ได้`,
  ],
  [/^(.+) not found$/, (what) => `ไม่พบ${TH_API_THINGS[what] ?? what}`],
  [/^Build (.+) already exists in this release$/, (n) => `Build ${n} มีอยู่แล้วในรุ่นปล่อยนี้`],
  [/^Case code (.*) is already used in this suite$/, (n) => `รหัสเคส ${n} ถูกใช้แล้วในชุดทดสอบนี้`],
  [
    /^A case set named “(.+)” already exists in this suite$/,
    (n) => `มีชุดเคสชื่อ “${n}” ในชุดทดสอบนี้แล้ว`,
  ],
  [/^A device named "(.+)" already exists$/, (n) => `มีอุปกรณ์ชื่อ "${n}" แล้ว`],
  [
    /^Doc no\. (.+) is already used in this project$/,
    (n) => `เลขที่เอกสาร ${n} ถูกใช้แล้วในโปรเจกต์นี้`,
  ],
  [/^Project key (.+) is already used$/, (n) => `คีย์โปรเจกต์ ${n} ถูกใช้แล้ว`],
  [/^A requirement with the ID (.+) already exists$/, (n) => `มีข้อกำหนดรหัส ${n} อยู่แล้ว`],
  [
    /^Run code (.+) is already used in this test plan$/,
    (n) => `รหัสรอบทดสอบ ${n} ถูกใช้แล้วในแผนทดสอบนี้`,
  ],
  [/^A shared step named “(.+)” already exists$/, (n) => `มีขั้นตอนร่วมชื่อ “${n}” อยู่แล้ว`],
  [/^A stand with the code (.+) already exists$/, (n) => `มีสแตนด์รหัส ${n} อยู่แล้ว`],
  [/^A zone named (.+) already exists$/, (n) => `มีโซนชื่อ ${n} อยู่แล้ว`],
  [/^Prefix (.+) is already used in this project$/, (n) => `คำนำหน้า ${n} ถูกใช้แล้วในโปรเจกต์นี้`],
  [/^Username (.+) is already used$/, (n) => `ชื่อผู้ใช้ ${n} ถูกใช้แล้ว`],
  [/^You already have a view named "(.+)"$/, (n) => `คุณมีมุมมองชื่อ "${n}" อยู่แล้ว`],
  [/^The code (.+) exists already$/, (n) => `มีรหัส ${n} อยู่แล้ว`],
  [
    /^The group (.+) has the function (.+) already$/,
    (group, name) => `กลุ่ม ${group} มีฟังก์ชัน ${name} อยู่แล้ว`,
  ],
  [/^Model (.+) is retired: restore it first$/, (n) => `รุ่น ${n} เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน`],
  [
    /^Function (.+) is retired: restore it first$/,
    (n) => `ฟังก์ชัน ${n} เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน`,
  ],
  [
    /^Function (.+) has a spec in (\d+) model\(s\): retire it instead$/,
    (name, n) => `${name} มีค่าสเปคใน ${n} รุ่น ให้เลิกใช้แทนการลบ`,
  ],
  [
    /^Function (.+) is used by the Excel import: retire it instead$/,
    (n) => `การนำเข้า Excel ใช้ ${n} อยู่ ให้เลิกใช้แทนการลบ`,
  ],
  [/^Size (.+) is already in the list$/, (n) => `มีขนาด ${n} ในรายการแล้ว`],
  [/^Size (.+) is retired: restore it first$/, (n) => `ขนาด ${n} เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน`],
  [
    /^.+ is used by (\d+) model\(s\): retire it instead$/,
    (n) => `มี ${n} รุ่นใช้อยู่ ให้เลิกใช้แทนการลบ`,
  ],
  [
    /^(?:Class|Model) (\S+) has (?:\d+ class\(es\) with )?SW\/EEPROM IDs recorded: retire it instead$/,
    (n) => `${n} มีชุด SW/EEPROM ที่บันทึกไว้ ให้เลิกใช้แทนการลบ`,
  ],
  [
    /^Class (.+) or its model is retired: restore it first$/,
    (n) => `คลาส ${n} หรือรุ่นของคลาสนี้เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน`,
  ],
  [
    /^Class (.+) has no SW\/EEPROM set to correct$/,
    (n) => `คลาส ${n} ยังไม่มีชุด SW/EEPROM ให้แก้`,
  ],
  [
    /^The start must be from (\S+) to (\S+)$/,
    (from, to) => `วันเริ่มต้องอยู่ระหว่าง ${from} ถึง ${to}`,
  ],
  [/^The start must be (\S+) or earlier$/, (n) => `วันเริ่มต้องเป็น ${n} หรือก่อนหน้านั้น`],
  [
    /^The label of these IDs stays (\S+): only Change to Final or Back to Develop changes it$/,
    (n) =>
      `ป้ายของเลขชุดนี้ยังเป็น ${n} เปลี่ยนได้ด้วย “เปลี่ยนเป็น Final” หรือ “กลับเป็น Develop” เท่านั้น`,
  ],
  [
    /^Function (.+) is named by (\d+) change point\(s\): retire it instead$/,
    (name, n) => `มีจุดเปลี่ยน ${n} จุดที่ใช้ ${name} ให้เลิกใช้แทนการลบ`,
  ],
  [
    /^Server feature (.+) exists already and is retired: restore it instead$/,
    (n) => `ฟีเจอร์ ${n} มีอยู่แล้วแต่เลิกใช้อยู่ ให้นำกลับมาใช้แทน`,
  ],
  [/^Server feature (.+) exists already$/, (n) => `มีฟีเจอร์ ${n} อยู่แล้ว`],
  [
    /^Server feature (.+) is retired: restore it first$/,
    (n) => `ฟีเจอร์ ${n} เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน`,
  ],
  [
    /^Version (.+) is retired: restore it first$/,
    (n) => `เวอร์ชัน ${n} เลิกใช้แล้ว ให้นำกลับมาใช้ก่อน`,
  ],
  [/^Not a market of the model: (.+)$/, (n) => `ไม่ใช่ตลาดของรุ่นนี้: ${n}`],
  [/^At most (\d+) change points$/, (n) => `ใส่จุดเปลี่ยนได้ไม่เกิน ${n} จุด`],
  [/^"(.+)" is already used$/, (n) => `"${n}" ถูกใช้แล้ว`],
  [/^One request takes at most (\d+) runs$/, (n) => `มอบได้ครั้งละไม่เกิน ${n} รอบการทดสอบ`],
  [/^Rows per page: (.+)$/, (n) => `จำนวนแถวต่อหน้าที่เลือกได้: ${n}`],
  [/^(.+) is not held by anyone$/, (n) => `${n} ไม่มีใครถืออยู่`],
  [/^(.+) changed hands, look again$/, (n) => `${n} เปลี่ยนผู้ถือแล้ว ดูอีกครั้ง`],
];

/** An error message from the API in Thai when the language in use is Thai; otherwise as it came. */
export function translateApiMessage(locale: 'en' | 'th', message: string): string {
  if (locale !== 'th') return message;
  const fixed = TH_API_ERRORS[message];
  if (fixed) return fixed;
  for (const [pattern, thai] of NAMED) {
    const m = pattern.exec(message);
    if (m) return thai(m[1]!, m[2]!);
  }
  return message;
}
