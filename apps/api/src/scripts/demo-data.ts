/**
 * Fictional demo content for `pnpm db:seed`: a smart air-conditioner controller project. Nothing
 * here comes from a real product or test report.
 */
import type {
  CasePriority,
  CaseType,
  DefectSeverity,
  DeviceLibrary,
  ProjectRole,
  ResultStatus,
} from '@tmt/shared';

export const DEMO_PROJECT = {
  key: 'DEMO',
  name: 'Smart AC controller (demo)',
  description: 'Demo data: firmware and app tests of a fictional smart air-conditioner controller',
  docNoPattern: '{YY}TR-DEMO-{MM}-{SEQ}',
} as const;

export interface DemoUser {
  username: string;
  displayName: string;
  role: ProjectRole;
}

/** Accounts created for the demo, one per project role. */
export const DEMO_USERS: readonly DemoUser[] = [
  { username: 'demo.lead', displayName: 'Demo Lead', role: 'lead' },
  { username: 'demo.manager', displayName: 'Demo Manager', role: 'manager' },
  { username: 'demo.tester', displayName: 'Demo Tester', role: 'tester' },
  { username: 'demo.dev1', displayName: 'Demo Developer One', role: 'developer' },
  { username: 'demo.dev2', displayName: 'Demo Developer Two', role: 'developer' },
  { username: 'demo.viewer', displayName: 'Demo Viewer', role: 'viewer' },
];

/** The active release started a week ago and ends in `endInDays` days (dates are relative to the seed day). */
export interface DemoRelease {
  name: string;
  status: 'planned' | 'active' | 'completed';
  startInDays?: number;
  endInDays?: number;
}

export const DEMO_RELEASES: readonly DemoRelease[] = [
  { name: 'v1.0', status: 'active', startInDays: -7, endInDays: 14 },
  { name: 'v1.1', status: 'planned' },
];

/** Application builds per release (index into DEMO_RELEASES); runs and defects refer to them by name. */
export const DEMO_BUILDS = [
  {
    release: 0,
    name: '1.0.0(1.0.0)',
    notes: 'First build handed to test',
    builtDate: '2026-11-02',
  },
  {
    release: 0,
    name: '1.0.0(2.0.0)',
    notes: 'Bug fixes found in 1.0.0(1.0.0)',
    builtDate: '2026-11-09',
  },
  {
    release: 0,
    name: '1.0.0(3.0.0)',
    notes: 'Release candidate',
    builtDate: '2026-11-16',
  },
  { release: 1, name: '1.1.0(1.0.0)', notes: 'First build of the next step', builtDate: null },
] as const;

export const DEMO_SHARED_STEP = {
  name: 'Sign in to the app',
  description: 'Used by every case that starts from the home screen',
  steps: [
    { action: 'Open the app', expected: 'The sign-in page is shown' },
    { action: 'Sign in with the test account', expected: 'The home screen lists the units' },
  ],
} as const;

export type DemoCase = readonly [title: string, type: CaseType, priority: CasePriority];

export interface DemoSuite {
  name: string;
  /** Big topic the suite belongs to (empty = the suite name). */
  topic?: string;
  prefix: string;
  /** Environment labels a run of this suite fills in. */
  envTemplate: readonly string[];
  sections: Record<string, readonly DemoCase[]>;
}

const ADAPTER_SECTIONS: DemoSuite['sections'] = {
  Pairing: [
    ['Pair with 2.4 GHz router', 'Normal', 'critical'],
    ['Pair with wrong password', 'Abnormal', 'high'],
    ['Pair while router reboots', 'Abnormal', 'medium'],
  ],
  'Cloud sync': [
    ['Status reaches app within 3 s', 'Normal', 'high'],
    ['Command queued while offline', 'Abnormal', 'medium'],
    ['Firmware update over the air', 'Normal', 'critical'],
  ],
};

export const DEMO_SUITES: readonly DemoSuite[] = [
  {
    name: 'Unit operation test',
    topic: 'Unit operation test',
    prefix: 'UO',
    envTemplate: ['Unit model', 'FW version'],
    sections: {
      Power: [
        ['Power on from standby', 'Normal', 'critical'],
        ['Power off during compressor start', 'Abnormal', 'high'],
      ],
      Mode: [
        ['Switch Cool → Heat → Dry → Fan', 'Normal', 'high'],
        ['Mode change while defrosting', 'Abnormal', 'medium'],
      ],
      Temperature: [
        ['Set 16 °C – lower limit', 'Normal', 'high'],
        ['Set 32 °C – upper limit', 'Normal', 'high'],
        ['0.5 °C step in Auto mode', 'Normal', 'low'],
      ],
      Timer: [
        ['On-timer 1 h', 'Normal', 'medium'],
        ['Off-timer across midnight', 'Normal', 'medium'],
        ['Cancel timer after power failure', 'Abnormal', 'high'],
      ],
    },
  },
  {
    name: 'Modbus system test',
    topic: 'Modbus system test',
    prefix: 'MB',
    envTemplate: ['Unit model', 'FW version', 'Modbus master'],
    sections: {
      'Read registers': [
        ['Read operating mode register', 'Normal', 'critical'],
        ['Read room temperature register', 'Normal', 'high'],
      ],
      'Write setpoint': [
        ['Write setpoint 25 °C', 'Normal', 'high'],
        ['Write setpoint out of range', 'Abnormal', 'medium'],
        ['Setpoint upper limit is 30 °C', 'Boundary', 'high'],
      ],
      'Error handling': [['Timeout when the unit is off', 'Abnormal', 'high']],
    },
  },
  {
    name: 'Adapter operation test – Model A',
    topic: 'Adapter operation test',
    prefix: 'AO',
    envTemplate: [
      'Platform',
      'OS ver',
      'Mobile model',
      'App version',
      'Unit model',
      'FW version',
      'Router',
    ],
    sections: ADAPTER_SECTIONS,
  },
  {
    name: 'Adapter operation test – Model B',
    topic: 'Adapter operation test',
    prefix: 'AP',
    envTemplate: [
      'Platform',
      'OS ver',
      'Mobile model',
      'App version',
      'Unit model',
      'FW version',
      'Router',
    ],
    sections: ADAPTER_SECTIONS,
  },
];

/** A step-by-step case (with the shared steps) added to the Adapter operation test – Model A suite. */
export const DEMO_STEPS_CASE = {
  title: 'Unit appears in the app after pairing',
  priority: 'high' as CasePriority,
  steps: [
    { action: 'Open the unit list', expected: 'The paired unit is listed as online' },
    { action: 'Tap the unit', expected: 'Mode and temperature match the remote control' },
  ],
} as const;

export const DEMO_PLAN = {
  docNo: '26TR-DEMO-01-001',
  title: 'v1.0 system test',
  purpose: 'Confirm unit operation, Modbus and Wi-Fi adapter functions before release v1.0',
  testMethod: 'Manual test on the bench unit',
  judgementCriteria: 'All critical and high priority cases are OK',
  /** Planned first and last day of testing, in days from the seed day (they feed the Gantt chart). */
  startInDays: -7,
  dueInDays: 14,
} as const;

/** Lists behind the environment labels (Platform → OS ver / Mobile model depend on each other). */
/** `[type, value, parent value]` rows of the demo device library (parent = last item with that value). */
const DEMO_LIBRARY_ROWS: [string, string, string?][] = [
  ['Type', 'RA'],
  ['Unit model', 'Model A', 'RA'],
  ['FW version', '1.0.0-rc1', 'Model A'],
  ['Unit model', 'Model B', 'RA'],
  ['FW version', '1.0.0-rc2', 'Model B'],
  ['Platform', 'Android'],
  ['Mobile model', 'Phone A', 'Android'],
  ['OS ver', '15', 'Phone A'],
  ['Resolution', '1080 x 2400', 'Phone A'],
  ['Mobile model', 'Phone B', 'Android'],
  ['OS ver', '14', 'Phone B'],
  ['Platform', 'iOS'],
  ['Mobile model', 'Phone C', 'iOS'],
  ['OS ver', '17', 'Phone C'],
  ['OS ver', '18', 'Phone C'],
  ['Resolution', '1170 x 2532', 'Phone C'],
  ['Adapter type', 'Gen 2'],
  ['Adapter FW', '2.1.0', 'Gen 2'],
  ['Adapter FW', '2.2.0', 'Gen 2'],
  ['Adapter type', 'Gen 3'],
  ['Adapter FW', '3.0.1', 'Gen 3'],
  ['Adapter type', 'Gen 4'],
  ['Adapter FW', '4.1.0', 'Gen 4'],
  ['Adapter FW', '4.2.0', 'Gen 4'],
];

/** Group names shown above the columns of a branch in view C (type label → group). */
const DEMO_LIBRARY_GROUPS: Record<string, string> = {
  Type: 'UNIT',
  Platform: 'PHONE',
  'Adapter type': 'ADAPTER',
};

/** Demo device library (neutral names). Values typed in runs that are not here stay unlisted. */
export const DEMO_DEVICE_LIBRARY: DeviceLibrary = (() => {
  const lib: DeviceLibrary = { types: [], items: [] };
  for (const [type, value, parent] of DEMO_LIBRARY_ROWS) {
    let t = lib.types.find((x) => x.label === type);
    if (!t)
      lib.types.push(
        (t = {
          id: `t${lib.types.length + 1}`,
          label: type,
          color: null,
          group: DEMO_LIBRARY_GROUPS[type] ?? '',
          headerColor: null,
        }),
      );
    const p = parent ? [...lib.items].reverse().find((i) => i.value === parent) : undefined;
    lib.items.push({
      id: `i${lib.items.length + 1}`,
      typeId: t.id,
      value,
      parentId: p?.id ?? null,
      note: '',
      color: null,
    });
  }
  return lib;
})();

export interface DemoRun {
  /** Index in DEMO_SUITES. */
  suite: number;
  code: string;
  /** Environment of the run: label → value (values not in the library stay as typed). */
  environment: Record<string, string>;
  /** Build name in DEMO_BUILDS. */
  build: string;
  /**
   * Who holds the run: the tester, no one (still to hand out) or the lead. The lead's suites are
   * handed out through the topics API, like the Team page does it.
   */
  holder: 'tester' | 'none' | 'lead';
  /** Due date in days from the seed day. */
  dueInDays: number;
}

const APP = { 'App version': '1.0.0' };
const ADAPTER_UNIT_A = { 'Unit model': 'Model A', 'FW version': '1.0.0-rc1', Router: 'AX3000' };
const ADAPTER_UNIT_B = { 'Unit model': 'Model B', 'FW version': '1.0.0-rc2', Router: 'AX3000' };

/** Eight runs: several configurations of the same suite give the summary something to group by. */
export const DEMO_RUNS: readonly DemoRun[] = [
  {
    suite: 0,
    code: 'RUN-1',
    environment: { 'Unit model': 'Model A', 'FW version': '1.0.0-rc1' },
    build: '1.0.0(1.0.0)',
    holder: 'tester',
    dueInDays: 10,
  },
  {
    suite: 0,
    code: 'RUN-2',
    environment: { 'Unit model': 'Model B', 'FW version': '1.0.0-rc2' },
    build: '1.0.0(2.0.0)',
    holder: 'tester',
    dueInDays: 10,
  },
  {
    suite: 1,
    code: 'RUN-3',
    environment: {
      'Unit model': 'Model A',
      'FW version': '1.0.0-rc1',
      'Modbus master': 'PLC simulator',
    },
    build: '1.0.0(2.0.0)',
    holder: 'none',
    dueInDays: 12,
  },
  {
    suite: 2,
    code: 'RUN-4',
    environment: {
      Platform: 'Android',
      'OS ver': '15',
      'Mobile model': 'Phone A',
      ...APP,
      ...ADAPTER_UNIT_A,
    },
    build: '1.0.0(2.0.0)',
    holder: 'tester',
    dueInDays: 8,
  },
  {
    suite: 2,
    code: 'RUN-5',
    environment: {
      Platform: 'iOS',
      'OS ver': '18',
      'Mobile model': 'Phone C',
      ...APP,
      ...ADAPTER_UNIT_A,
    },
    build: '1.0.0(2.0.0)',
    holder: 'tester',
    dueInDays: 8,
  },
  {
    suite: 2,
    code: 'RUN-6',
    environment: {
      Platform: 'Android',
      'OS ver': '14',
      'Mobile model': 'Phone B',
      ...APP,
      ...ADAPTER_UNIT_A,
    },
    build: '1.0.0(2.0.0)',
    holder: 'tester',
    dueInDays: 8,
  },
  {
    suite: 3,
    code: 'RUN-7',
    environment: {
      Platform: 'Android',
      'OS ver': '15',
      'Mobile model': 'Phone A',
      ...APP,
      ...ADAPTER_UNIT_B,
    },
    build: '1.0.0(3.0.0)',
    holder: 'lead',
    dueInDays: 14,
  },
  {
    suite: 3,
    code: 'RUN-8',
    environment: {
      Platform: 'iOS',
      'OS ver': '17',
      'Mobile model': 'Phone C',
      ...APP,
      ...ADAPTER_UNIT_B,
    },
    build: '1.0.0(3.0.0)',
    holder: 'lead',
    dueInDays: 14,
  },
];

/** Repeating result pattern applied to the run cases (`untested` ones are left alone). */
export const DEMO_RESULT_PATTERN: readonly ResultStatus[] = [
  'ok',
  'ok',
  'ok',
  'ng',
  'ok',
  'ok_cond',
  'ok',
  'blocked',
  'ok',
  'untested',
  'ok',
];

/** Fixing teams of the demo project; the lead gets the defects sent to the team. */
export const DEMO_TEAMS: readonly { name: string; lead: string; members: readonly string[] }[] = [
  { name: 'App', lead: 'demo.dev1', members: ['demo.dev2'] },
  { name: 'Firmware', lead: 'demo.dev2', members: [] },
];

export interface DemoDefect {
  title: string;
  /** Name of a team in DEMO_TEAMS the defect is sent to (its lead becomes the assignee). */
  fixingTeam?: string;
  severity: DefectSeverity;
  priority: 'high' | 'medium' | 'low';
  steps?: string;
  expected?: string;
  actual?: string;
  /** Names of builds in DEMO_BUILDS. */
  foundInBuild?: string;
  fixedInBuild?: string;
  /** Linked to the first NG result of the demo runs. */
  linkToFirstNg?: boolean;
  /** Linked to the NG result with this index (in run order), for the release summary sources. */
  linkToNg?: number;
  /** Closed after the retest (needs `fixedInBuild`). */
  closed?: boolean;
  /** Times the defect is reopened after it was resolved (needs `resolved`); the last move is Resolved again. */
  reopens?: number;
  /** Moved to Resolved (needs `fixedInBuild`): its failed case waits for a retest on that build. */
  resolved?: boolean;
  comment?: string;
  /** Days since it was reported (the seed backdates it, so the Stuck view of Defects has data). */
  ageDays?: number;
}

export const DEMO_DEFECTS: readonly DemoDefect[] = [
  {
    title: 'Mode switch to Dry ignored while defrost is running',
    fixingTeam: 'Firmware',
    severity: 'major',
    priority: 'high',
    steps: '1. Run Heat until defrost starts\n2. Press MODE to select Dry',
    expected: 'The unit changes to Dry after defrost',
    actual: 'The mode stays Heat while the display shows Dry',
    foundInBuild: '1.0.0(1.0.0)',
    fixedInBuild: '1.0.0(2.0.0)',
    linkToFirstNg: true,
    resolved: true,
    reopens: 1,
    comment: 'Reproduced on bench unit A with firmware 1.0.0-rc1.',
    ageDays: 2,
  },
  {
    title: 'App shows offline for 10 s after a router reboot',
    fixingTeam: 'App',
    severity: 'minor',
    priority: 'medium',
    foundInBuild: '1.0.0(2.0.0)',
    ageDays: 4,
  },
  {
    title: 'Setpoint 16 °C is rejected by the Modbus master',
    severity: 'major',
    priority: 'medium',
    foundInBuild: '1.0.0(1.0.0)',
    fixedInBuild: '1.0.0(2.0.0)',
    resolved: true,
    reopens: 2,
    comment: 'Fixed twice and still reproduced with the register map of Model B.',
    ageDays: 1,
  },
  {
    title: 'Schedule timer skips the first run after a power cut',
    fixingTeam: 'App',
    severity: 'major',
    priority: 'high',
    foundInBuild: '1.0.0(1.0.0)',
    ageDays: 6,
  },
  {
    title: 'Fan speed Low shows as Medium on the wall controller',
    severity: 'minor',
    priority: 'low',
    foundInBuild: '1.0.0(2.0.0)',
  },
  {
    title: 'Room temperature reads 2 °C high after power on',
    fixingTeam: 'Firmware',
    severity: 'critical',
    priority: 'high',
    foundInBuild: '1.0.0(1.0.0)',
    fixedInBuild: '1.0.0(2.0.0)',
    linkToNg: 1,
    closed: true,
  },
  {
    title: 'Timer off is lost after a power cut',
    severity: 'major',
    priority: 'medium',
    foundInBuild: '1.0.0(1.0.0)',
    fixedInBuild: '1.0.0(3.0.0)',
    // Same case as the room temperature defect, so "Where defects come from" has groups of different sizes.
    linkToNg: 1,
    closed: true,
  },
  {
    title: 'Fan speed register returns the old value once',
    severity: 'minor',
    priority: 'low',
    foundInBuild: '1.0.0(1.0.0)',
    fixedInBuild: '1.0.0(2.0.0)',
    linkToNg: 1,
    closed: true,
  },
  {
    title: 'Pairing screen keeps spinning after a wrong password',
    fixingTeam: 'App',
    severity: 'minor',
    priority: 'medium',
    foundInBuild: '1.0.0(2.0.0)',
    fixedInBuild: '1.0.0(3.0.0)',
    linkToNg: 4,
    closed: true,
  },
  {
    title: 'Button label cut off on small phones',
    fixingTeam: 'App',
    severity: 'trivial',
    priority: 'low',
    foundInBuild: '1.0.0(2.0.0)',
    fixedInBuild: '1.0.0(3.0.0)',
    linkToNg: 4,
    closed: true,
  },
  {
    title: 'Swing setting not kept after mode change',
    severity: 'minor',
    priority: 'low',
    foundInBuild: '1.0.0(3.0.0)',
    linkToNg: 5,
  },
];

/** A suite and a case title of DEMO_SUITES: how a requirement names the cases that test it. */
export type DemoCaseRef = readonly [suite: number, title: string];

export interface DemoRequirement {
  key: string;
  title: string;
  description?: string;
  /** Document the requirement was taken from (PDF, minutes): kept as text. */
  sourceRef?: string;
  /** Cases linked in the requirements table. */
  linked: readonly DemoCaseRef[];
  /** Cases that only write the key in their References field. */
  cited?: readonly DemoCaseRef[];
  /** Edited after the cases were linked: the requirement then asks for a review of its cases. */
  reworded?: string;
}

/** Requirements typed in by hand; one of them has no case yet, which the traceability report flags. */
export const DEMO_REQUIREMENTS: readonly DemoRequirement[] = [
  {
    key: 'REQ-001',
    title: 'The unit powers on from standby within 3 seconds',
    description: 'From the remote command to the ready tone, at room temperature.',
    sourceRef: 'Spec 26-AC-001 §4.2 (PDF)',
    linked: [[0, 'Power on from standby']],
    cited: [[0, 'Power off during compressor start']],
  },
  {
    key: 'REQ-002',
    title: 'Modbus master can read and write the setpoint',
    sourceRef: 'Minutes of the 2026-10-28 design review',
    linked: [
      [1, 'Read operating mode register'],
      [1, 'Write setpoint 25 °C'],
      [1, 'Write setpoint out of range'],
    ],
    reworded: 'Modbus master can read and write the setpoint and the operating mode',
  },
  {
    key: 'REQ-003',
    title: 'The adapter pairs with a 2.4 GHz router',
    linked: [
      [2, 'Pair with 2.4 GHz router'],
      [3, 'Pair with 2.4 GHz router'],
    ],
    cited: [[2, 'Pair with wrong password']],
  },
  {
    key: 'REQ-004',
    title: 'Firmware can be updated over the air',
    description: 'Not tested yet: the cases are still to be written.',
    linked: [],
  },
];

export interface DemoSession {
  title: string;
  charter: string;
  timeBoxMinutes: number;
  environment: Record<string, string>;
  build: string;
  /** Requirement keys or specs the session explores. */
  references?: string;
  state: 'planned' | 'in_progress' | 'completed';
  notes?: readonly { kind: 'note' | 'bug' | 'question' | 'idea'; body: string }[];
  summary?: string;
  /** Index in DEMO_DEFECTS of a defect found in the session. */
  defect?: number;
}

/** Exploratory sessions in each state, owned by the demo tester. */
export const DEMO_SESSIONS: readonly DemoSession[] = [
  {
    title: 'Pairing while the router restarts',
    charter: 'Explore pairing when the router reboots in the middle, looking for lost settings.',
    timeBoxMinutes: 60,
    environment: { Platform: 'Android', 'OS ver': '15', 'Mobile model': 'Phone A' },
    build: '1.0.0(2.0.0)',
    references: 'REQ-003',
    state: 'completed',
    notes: [
      {
        kind: 'note',
        body: 'Router reboot at 70 % of the pairing: the app waits without a message.',
      },
      { kind: 'bug', body: 'App shows offline for about 10 s after the router is back.' },
      { kind: 'question', body: 'Should the app retry pairing by itself?' },
    ],
    summary: 'Pairing recovers after a reboot, but the offline banner stays too long.',
    defect: 1,
  },
  {
    title: 'Mode changes during defrost',
    charter: 'Switch modes at different moments of the defrost cycle and compare unit and app.',
    timeBoxMinutes: 45,
    environment: { 'Unit model': 'Model A', 'FW version': '1.0.0-rc1' },
    build: '1.0.0(1.0.0)',
    references: 'REQ-001',
    state: 'in_progress',
    notes: [{ kind: 'idea', body: 'Try the same with the remote control and the app at once.' }],
  },
  {
    title: 'Timer after a power failure',
    charter: 'Cut the power with an on-timer set, restore it and check what the unit remembers.',
    timeBoxMinutes: 30,
    environment: { 'Unit model': 'Model B' },
    build: '1.0.0(2.0.0)',
    state: 'planned',
  },
];

/** A saved view of the summary report: shared with the project. */
export const DEMO_VIEWS = [
  {
    name: 'Platform × topic',
    shared: true,
    config: { rows: 'Platform', cols: '@topic', filters: {} },
  },
] as const;

/** Devices the team tests with; `repair` sends one to the repair state. */
export const DEMO_DEVICES = [
  { kind: 'unit', name: 'Unit A', model: 'Model A', serial: 'SN-0001', osVersion: '1.0.0-rc1' },
  { kind: 'unit', name: 'Unit B', model: 'Model B', serial: 'SN-0002', osVersion: '1.0.0-rc2' },
  { kind: 'phone', name: 'PH-01', model: 'Phone A', osVersion: '15' },
  { kind: 'phone', name: 'PH-03', model: 'Phone C', osVersion: '18' },
  { kind: 'router', name: 'Router R1', model: 'AX3000', osVersion: 'FW 1.4', repair: true },
] as const;

/** Technician account of the demo: sees only the test stands. */
export const DEMO_TECHNICIAN = { username: 'demo.tech', displayName: 'Demo Technician' };

/** Server team account of the demo: edits the server features, in no project. */
export const DEMO_SERVER_TEAM = { username: 'demo.server', displayName: 'Demo Server' };

/**
 * Lab layout of the demo: zones with stands and the model installed on each (null = empty).
 * Neutral model names only.
 */
export const DEMO_STAND_ZONES: readonly {
  name: string;
  stands: readonly { code: string; model: string | null; inCharge?: string }[];
}[] = [
  {
    name: 'Zone A',
    stands: [
      { code: 'L1/A-1', model: 'ACU-25', inCharge: 'Demo Tester' },
      { code: 'L1/A-2', model: 'IoT gateway' },
      { code: 'L2/A-1', model: null },
      { code: 'L2/A-2', model: 'ACU-50', inCharge: 'Demo Lead' },
    ],
  },
  {
    name: 'Zone B',
    stands: [
      { code: 'L1/B-1', model: 'ACU-35X', inCharge: 'Demo Tester' },
      { code: 'L1/B-2', model: null },
      { code: 'L2/B-1', model: 'ACU-71' },
      { code: 'L2/B-2', model: 'ACU-60' },
    ],
  },
];
