/** The headers of the columns that are not functions, in English and Thai. */
import type { CatalogWorkbookField, CatalogWorkbookIdPlace } from '@tmt/shared';
import { canon } from '../synonyms';

/** `rowNumber`: a running number, not read. */
export type CatalogIdentityField =
  'code' | CatalogWorkbookIdPlace | Exclude<CatalogWorkbookField, 'manualUrl'> | 'rowNumber';

const INDOOR = ['indoor', 'indoor unit', 'IDU', 'IND', 'เครื่องใน', 'ตัวใน', 'คอยล์เย็น'];

/** The names of an ID column; the file has the indoor IDs, so a plain name is one too. */
const idLabels = (words: readonly string[]): string[] =>
  words.flatMap((w) => {
    const names = [`${w} ID`, w];
    return [
      ...names,
      ...names.flatMap((name) => INDOOR.flatMap((at) => [`${name} ${at}`, `${at} ${name}`])),
      `${w} code`,
      `${w} no`,
      `${w} version`,
      `รหัส ${w}`,
      `เวอร์ชัน ${w}`,
    ];
  });

/** The usual header first: when two columns fit, the one with the earlier label counts. */
const LABELS: Readonly<Record<CatalogIdentityField, readonly string[]>> = {
  code: [
    'Model code',
    'Model',
    'Models',
    'Model name',
    'Model no',
    'Model number',
    'Model ID',
    'AC model',
    'AC model code',
    'Unit model',
    'Indoor model',
    'Model family',
    'Family code',
    'รุ่น',
    'รหัสรุ่น',
    'ชื่อรุ่น',
    'รุ่นแอร์',
    'รุ่นเครื่องปรับอากาศ',
    'โมเดล',
    'รหัสโมเดล',
  ],
  swIndoor: idLabels(['SW', 'S/W', 'Software', 'ซอฟต์แวร์']),
  eepromIndoor: idLabels(['EEPROM', 'EPROM', 'EPPROM', 'E2PROM', 'อีพรอม']),
  gen: ['Gen', 'Generation', 'เจน', 'เจเนอเรชัน', 'เจเนอเรชั่น', 'เจนเนอเรชัน', 'เจนเนอเรชั่น'],
  fitment: [
    'Built in / Option',
    'Built in or option',
    'Option / Built in',
    'Built in',
    'Fitment',
    'Installation',
    'การติดตั้ง',
    'ในตัว / อุปกรณ์เสริม',
    'ติดตั้งในตัว / อุปกรณ์เสริม',
  ],
  markets: [
    'Market',
    'Markets',
    'Market code',
    'Country',
    'Countries',
    'Country code',
    'Region',
    'Destination',
    'ตลาด',
    'รหัสตลาด',
    'ตลาดที่ขาย',
    'ประเทศ',
    'รหัสประเทศ',
  ],
  marketStatus: [
    'CUR / NEW',
    'NEW / CUR',
    'Current / New',
    'New / Current',
    'New or current',
    'Current or new',
    'Status',
    'Market status',
    'Model status',
    'Sales status',
    'สถานะ',
    'สถานะการขาย',
    'สถานะตลาด',
    'สถานะรุ่น',
    'ใหม่ / ปัจจุบัน',
    'ปัจจุบัน / ใหม่',
  ],
  remark: ['Remark', 'Remarks', 'Note', 'Notes', 'Comment', 'Comments', 'หมายเหตุ', 'บันทึก'],
  remoteCode: [
    'R/C code',
    'R/C',
    'R/C model',
    'R/C no',
    'Remote',
    'Remote code',
    'Remote model',
    'Remote control',
    'Remote controller',
    'Remote control code',
    'Remote controller code',
    'รีโมท',
    'รีโมต',
    'รหัสรีโมท',
    'รหัสรีโมต',
    'รุ่นรีโมท',
    'รุ่นรีโมต',
    'รหัสรีโมทคอนโทรล',
  ],
  rowNumber: ['No', 'Item no', 'ลำดับ', 'ลำดับที่', 'ที่'],
};

/** Headers of the column that says app or remote; its cells decide, the header only helps. */
const PATH_LABELS = [
  'Control',
  'Controlled by',
  'Control by',
  'Control path',
  'Control method',
  'Control via',
  'Control type',
  'Via',
  'ควบคุม',
  'ควบคุมด้วย',
  'ควบคุมผ่าน',
  'ช่องทาง',
  'ช่องทางควบคุม',
  'วิธีควบคุม',
];

export interface KnownHeader {
  field: CatalogIdentityField;
  /** Place in the list of labels. */
  rank: number;
}

const KNOWN = new Map<string, KnownHeader>();
for (const [field, labels] of Object.entries(LABELS)) {
  for (const [rank, label] of labels.entries()) {
    const key = canon(label);
    if (!KNOWN.has(key)) KNOWN.set(key, { field: field as CatalogIdentityField, rank });
  }
}
const PATH_KEYS = new Set(PATH_LABELS.map(canon));

/** The whole header must be a known one: "SW ID (Outdoor)" is not the indoor ID. */
export function knownHeader(header: string): KnownHeader | null {
  if (header === '#') return { field: 'rowNumber', rank: 0 };
  return KNOWN.get(canon(header)) ?? null;
}

const OUTDOOR = /outdoor|\bod(u|\b)|นอก|คอยล์ร้อน/i;

/** A name below a group: both together, else the name alone. */
export function knownHeaderIn(group: string, name: string): KnownHeader | null {
  const known = knownHeader(`${group} ${name}`) ?? knownHeader(name);
  const isId = known?.field === 'swIndoor' || known?.field === 'eepromIndoor';
  return isId && OUTDOOR.test(group) ? null : known;
}

export function isControlPathHeader(header: string): boolean {
  return PATH_KEYS.has(canon(header));
}
