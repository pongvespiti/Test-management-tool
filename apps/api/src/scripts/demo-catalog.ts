/** Fictional AC models for `pnpm db:seed`. Nothing here comes from a real product. */
import type {
  CatalogAppStatus,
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
  // Listed before anybody knows its sizes.
  { code: 'ACP**G', markets: ['TH'], marketStatus: 'new', gen: 'Gen 5', sizes: [] },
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

/** App versions of the demo; days count from the day of seeding, a negative one is in the past. */
export interface DemoAppVersion {
  name: string;
  targetDays: number;
  /** Day of the release; null = not released. */
  releasedDays: number | null;
  /** The planned release it had before, and when and why it got the one of `targetDays`. */
  movedTarget?: { fromDays: number; changedDays: number; reason: string };
}

/** Day the versions were entered; before every change of the plan. */
export const DEMO_VERSIONS_ENTERED_DAYS = -200;

export const DEMO_APP_VERSIONS: readonly DemoAppVersion[] = [
  { name: '0.9', targetDays: -150, releasedDays: -145 },
  { name: '1.0', targetDays: -30, releasedDays: -28 },
  {
    name: '1.1',
    targetDays: 30,
    releasedDays: null,
    movedTarget: { fromDays: 16, changedDays: -10, reason: 'The store review needs more time.' },
  },
  { name: '1.2', targetDays: 120, releasedDays: null },
];

/** One change of the app support of a model: a status, with the version for two of them. */
export interface DemoAppSupportChange {
  days: number;
  status: CatalogAppStatus;
  version?: string;
  reason?: string;
}

const LIST_STARTED = 'Entered when the list was started.';

/**
 * The plan of the demo models, each from its oldest change on. ACK**D was confirmed after 1.0 came
 * out, ACR**J still waits for that, ACU**X was moved twice; ACQ**H, ACN**F and ACP**G stay Not set.
 */
export const DEMO_APP_SUPPORTS: readonly {
  code: string;
  changes: readonly DemoAppSupportChange[];
}[] = [
  {
    code: 'ACK**A',
    changes: [{ days: -100, status: 'supported', version: '0.9', reason: LIST_STARTED }],
  },
  {
    code: 'ACK**D',
    changes: [
      { days: -70, status: 'planned', version: '1.0' },
      { days: -25, status: 'supported', version: '1.0' },
    ],
  },
  {
    code: 'ACL**C',
    changes: [{ days: -90, status: 'not_planned', reason: 'The model is discontinued.' }],
  },
  { code: 'ACR**J', changes: [{ days: -50, status: 'planned', version: '1.0' }] },
  {
    code: 'ACU**X',
    changes: [
      { days: -90, status: 'not_planned', reason: LIST_STARTED },
      {
        days: -80,
        status: 'planned',
        version: '1.0',
        reason: 'The product team asked for app control.',
      },
      {
        days: -35,
        status: 'planned',
        version: '1.2',
        reason: 'The pairing screen was not finished in time.',
      },
      {
        days: -6,
        status: 'planned',
        version: '1.1',
        reason: 'The adapter is ready earlier than expected.',
      },
    ],
  },
];

/** The features of the migration; the seed adds one that is missing. */
export const DEMO_SERVER_FEATURES = [
  { name: 'Energy monitoring', nameTh: 'ดูการใช้พลังงาน' },
  { name: 'Air card', nameTh: 'แอร์การ์ด' },
  { name: 'GPS Interlock', nameTh: null },
  { name: 'Service linkage', nameTh: 'เชื่อมต่อบริการ' },
] as const;

/** On in every version or from an app version, off, or cleared (Not recorded again). */
export type DemoServerValue = 'every version' | `from ${string}` | 'off' | 'clear';

/** One save of the server team: values of one feature for classes of one model. */
export interface DemoServerSave {
  code: string;
  feature: (typeof DEMO_SERVER_FEATURES)[number]['name'];
  days: number;
  values: readonly {
    /** Not given = every class. */
    sizes?: readonly number[];
    /** Not given = all markets. */
    market?: string;
    value: DemoServerValue;
  }[];
  reason?: string;
}

/**
 * The server features of the demo models, each from its oldest save on. Together they show every
 * state of the whole model; ACL**C has no value at all and ACP**G no class.
 */
export const DEMO_SERVER_SAVES: readonly DemoServerSave[] = [
  // Three start versions.
  {
    code: 'ACK**A',
    feature: 'Energy monitoring',
    days: -100,
    values: [
      { sizes: [18], value: 'from 0.9' },
      { sizes: [25], value: 'from 1.0' },
      { sizes: [35, 50], value: 'from 1.1' },
    ],
  },
  // Every version mixed with a later one.
  {
    code: 'ACK**A',
    feature: 'Service linkage',
    days: -98,
    values: [
      { sizes: [18, 25, 35], value: 'every version' },
      { sizes: [50], value: 'from 1.1' },
    ],
  },
  // Two versions, none released.
  {
    code: 'ACK**A',
    feature: 'Air card',
    days: -60,
    values: [
      { sizes: [18, 25], value: 'from 1.1' },
      { sizes: [35, 50], value: 'from 1.2' },
    ],
  },
  // On; it was planned for 1.1 first.
  { code: 'ACU**X', feature: 'Energy monitoring', days: -75, values: [{ value: 'from 1.1' }] },
  {
    code: 'ACU**X',
    feature: 'Energy monitoring',
    days: -40,
    values: [{ value: 'from 1.0' }],
    reason: 'The server is ready earlier.',
  },
  // A part of the classes, with a market of its own.
  {
    code: 'ACU**X',
    feature: 'Air card',
    days: -20,
    values: [{ sizes: [25, 35, 50], value: 'from 1.1' }],
  },
  {
    code: 'ACU**X',
    feature: 'Air card',
    days: -8,
    values: [
      { sizes: [50], value: 'clear' },
      { sizes: [35], market: 'TW', value: 'off' },
    ],
    reason: 'The adapter of class 50 is not decided yet.',
  },
  // Off.
  { code: 'ACU**X', feature: 'GPS Interlock', days: -15, values: [{ value: 'off' }] },
  // Two versions, one released.
  {
    code: 'ACK**D',
    feature: 'Energy monitoring',
    days: -45,
    values: [
      { sizes: [20, 25, 35, 50], value: 'from 1.0' },
      { sizes: [60], value: 'from 1.1' },
    ],
  },
  // One market only.
  {
    code: 'ACK**D',
    feature: 'Air card',
    days: -12,
    values: [{ value: 'from 1.1' }, { market: 'VN', value: 'off' }],
  },
  // Off for some classes, the others not recorded.
  {
    code: 'ACK**D',
    feature: 'GPS Interlock',
    days: -14,
    values: [{ sizes: [20, 25], value: 'off' }],
  },
  // On in every version.
  { code: 'ACK**D', feature: 'Service linkage', days: -90, values: [{ value: 'every version' }] },
  // Another market for each class.
  {
    code: 'ACQ**H',
    feature: 'Energy monitoring',
    days: -30,
    values: [
      { sizes: [25], market: 'TH', value: 'from 1.0' },
      { sizes: [35], market: 'VN', value: 'from 1.0' },
    ],
  },
  // Off in one market, the other not recorded.
  { code: 'ACQ**H', feature: 'GPS Interlock', days: -29, values: [{ market: 'VN', value: 'off' }] },
  { code: 'ACR**J', feature: 'Energy monitoring', days: -28, values: [{ value: 'off' }] },
  // Will be on.
  { code: 'ACN**F', feature: 'Energy monitoring', days: -5, values: [{ value: 'from 1.1' }] },
];
