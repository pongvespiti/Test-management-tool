/** Fictional AC models for `pnpm db:seed`. Nothing here comes from a real product. */
import type {
  CatalogChangeDecision,
  CatalogControlPath,
  CatalogMarketStatus,
  CatalogSetDTO,
  CatalogSpecValue,
} from '@tmt/shared';

export const DEMO_SIZES: readonly number[] = [18, 20, 22, 25, 35, 50, 60, 71];

/** A set a class uses from `validFrom` on (null = not known) until the next one of its list. */
export interface DemoSet extends Omit<CatalogSetDTO, 'id'> {
  validFrom: string | null;
}

export interface DemoChangePoint {
  text: string;
  decision: CatalogChangeDecision;
  reason: string;
  /** Names of `DEMO_FUNCTION_GROUPS`. */
  functions: readonly { name: string; controlPaths: readonly CatalogControlPath[] }[];
}

export interface DemoModel {
  code: string;
  markets: string[];
  marketStatus: CatalogMarketStatus;
  gen: string;
  remark?: string;
  /** Sizes of its classes. */
  sizes: readonly number[];
  /** Classes with another status than the model. */
  classStatus?: Readonly<Record<number, CatalogMarketStatus>>;
  /** SW/EEPROM sets by size, the oldest first; a class that is not named has none. */
  classSets?: Readonly<Record<number, readonly DemoSet[]>>;
  /** Size of the class that the IDs of the workbook belong to; an import asks when there is none. */
  referenceSize?: number;
}

const demoSet = (
  [swIndoor, swOutdoor, eepromIndoor, eepromOutdoor]: [string, string, string, string],
  label: DemoSet['label'],
  validFrom: string | null,
): DemoSet => ({ swIndoor, swOutdoor, eepromIndoor, eepromOutdoor, label, validFrom });

/** Develop, and used by classes of two models: Change to Final names both. */
const SHARED_DEVELOP_SET = demoSet(['SW-4122', '', 'EE-2218', ''], 'develop', '2026-12-08');

export const DEMO_MODELS: readonly DemoModel[] = [
  {
    code: 'ACK**A',
    markets: ['TH'],
    marketStatus: 'current',
    gen: 'Gen 3',
    sizes: [18, 25, 35, 50],
  },
  {
    code: 'ACL**C',
    markets: ['TW'],
    marketStatus: 'discontinued',
    gen: 'Gen 3',
    remark: 'Replaced by ACR**J',
    sizes: [22, 35],
  },
  {
    code: 'ACQ**H',
    markets: ['TH', 'VN'],
    marketStatus: 'discontinued',
    gen: 'Gen 4',
    sizes: [25, 35],
  },
  {
    code: 'ACK**D',
    markets: ['TH', 'VN'],
    marketStatus: 'current',
    gen: 'Gen 4',
    sizes: [20, 25, 35, 50, 60],
    referenceSize: 35,
    classSets: {
      // The same indoor SW as ACU35X. Recorded as Final, so its change points were not reviewed.
      35: [demoSet(['SW-4120', 'SW-5118', 'EE-2207', 'EE-3305'], 'final', null)],
      50: [SHARED_DEVELOP_SET],
    },
  },
  { code: 'ACR**J', markets: ['TW'], marketStatus: 'current', gen: 'Gen 3', sizes: [22, 35, 71] },
  { code: 'ACN**F', markets: ['TW'], marketStatus: 'new', gen: 'Gen 5', sizes: [35] },
  {
    code: 'ACU**X',
    markets: ['TH', 'TW'],
    marketStatus: 'current',
    gen: 'Gen 4',
    sizes: [25, 35, 50, 60],
    referenceSize: 35,
    classStatus: { 60: 'new' },
    // Class 60 has none. The current sets of 25 and 35 are Final (`DEMO_REVIEWS`).
    classSets: {
      25: [demoSet(['SW-4121', 'SW-5120', 'EE-2210', 'EE-3310'], 'develop', '2026-12-18')],
      35: [
        demoSet(['SW-4119', 'SW-5119', 'EE-2213', 'EE-3310'], 'develop', '2026-11-14'),
        demoSet(['SW-4120', 'SW-5120', 'EE-2214', 'EE-3310'], 'develop', '2026-11-26'),
      ],
      50: [SHARED_DEVELOP_SET],
    },
  },
];

/** Classes whose current set is changed from Develop to Final; no points = nothing changed. */
export const DEMO_REVIEWS: readonly { classCode: string; points: readonly DemoChangePoint[] }[] = [
  { classCode: 'ACU25X', points: [] },
  {
    classCode: 'ACU35X',
    points: [
      {
        text: 'Eco can now be switched on from the app. Before, the app could only read it.',
        decision: 'test_again',
        reason: 'The app sends a new command.',
        functions: [{ name: 'Eco', controlPaths: ['app'] }],
      },
      {
        text: 'Indoor fan speed was tuned.',
        decision: 'no_new_test',
        reason: 'Does not touch the app or the Wi-Fi adapter.',
        functions: [],
      },
    ],
  },
];

/** Values via app and via remote. */
export type DemoSpec = readonly [CatalogSpecValue, CatalogSpecValue];

export interface DemoFunction {
  name: string;
  nameTh?: string;
  /** Declared spec via app and via remote of the models that have one (`DEMO_SPEC_MODELS`). */
  spec: DemoSpec;
  /** Models of `DEMO_SPEC_MODELS` with another spec, by model code. */
  modelSpec?: Readonly<Record<string, DemoSpec>>;
}

/** Unit functions by group, both in the order they are shown. */
export const DEMO_FUNCTION_GROUPS: readonly {
  groupName: string;
  functions: readonly DemoFunction[];
}[] = [
  {
    groupName: 'Mode',
    functions: [
      { name: 'Cool', nameTh: 'ทำความเย็น', spec: ['read_write', 'read_write'] },
      { name: 'Dry', nameTh: 'ลดความชื้น', spec: ['read_write', 'read_write'] },
      { name: 'Fan', nameTh: 'พัดลม', spec: ['read_write', 'read_write'] },
    ],
  },
  {
    groupName: 'Special mode',
    functions: [
      { name: 'Eco', spec: ['read_write', 'read_write'] },
      // Via app two functions of ACK35D and ACU35X differ, which share an indoor SW number.
      {
        name: 'Turbo',
        spec: ['read_only', 'read_write'],
        modelSpec: { 'ACK**D': ['not_supported', 'read_write'] },
      },
      {
        name: 'Self clean',
        nameTh: 'ล้างตัวเอง',
        spec: ['not_supported', 'read_write'],
        modelSpec: { 'ACK**D': ['read_write', 'read_write'] },
      },
    ],
  },
  {
    groupName: 'Air flow swing',
    functions: [
      { name: 'Vertical swing', nameTh: 'ส่ายขึ้นลง', spec: ['read_write', 'read_write'] },
      { name: 'Horizontal swing', spec: ['unknown', 'not_supported'] },
    ],
  },
];

/** Models with a declared spec; the others have none yet. */
export const DEMO_SPEC_MODELS: readonly string[] = ['ACU**X', 'ACK**D'];
