/** Sample catalog records (not shipped: only `*.test.ts(x)` files import this module). */
import { jest } from '@jest/globals';
import {
  appSupportHistoryValues,
  serverValueHistoryValues,
  type AppVersionDTO,
  type AppVersionRefDTO,
  type CatalogAppStatus,
  type CatalogAppSupportDTO,
  type CatalogChangePointDTO,
  type CatalogClassDTO,
  type CatalogEarlierTestDTO,
  type CatalogEvidenceDTO,
  type CatalogFunctionDTO,
  type CatalogHistoryEntryDTO,
  type CatalogModelDetailDTO,
  type CatalogPeriodDTO,
  type CatalogPeriodSetDTO,
  type CatalogProposalDetailDTO,
  type CatalogProposalDTO,
  type CatalogServerFeatureDTO,
  type CatalogServerValueDTO,
  type CatalogSetClassDTO,
  type CatalogSetDetailDTO,
  type CatalogSizeDTO,
} from '@tmt/shared';
import { userRef } from '@/features/cases/test-utils';
import { makeAuth, makeUser } from '@/test/render';
import { typedIds } from './set-form-model';

const T0 = '2026-12-01T03:00:00.000Z';
export const LEAD = userRef(5, 'Demo Lead');

/** Sets "today" to 2026-12-22; only the date is faked, so user events keep working. */
export const freezeToday = () =>
  jest.useFakeTimers({
    now: new Date(2026, 11, 22, 10),
    doNotFake: [
      'hrtime',
      'nextTick',
      'performance',
      'queueMicrotask',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'requestIdleCallback',
      'cancelIdleCallback',
      'setImmediate',
      'clearImmediate',
      'setInterval',
      'clearInterval',
      'setTimeout',
      'clearTimeout',
    ],
  });

const authWith = (catalog: { edit: boolean; propose: boolean }) => {
  const user = makeUser();
  return {
    user,
    me: {
      ...makeAuth({ user }).me!,
      catalog: { read: true, editServerFeatures: catalog.edit, ...catalog },
    },
  };
};

/** What a lead or manager of any project gets from `/auth/me`. */
export const editorAuth = () => authWith({ edit: true, propose: true });

/** The same of a tester: sends requests, changes nothing. */
export const testerAuth = () => authWith({ edit: false, propose: true });

export const makeSize = (
  id: number,
  size: number,
  overrides: Partial<CatalogSizeDTO> = {},
): CatalogSizeDTO => ({ id, size, retiredAt: null, modelCount: 0, ...overrides });

export function makeClass(overrides: Partial<CatalogClassDTO> = {}): CatalogClassDTO {
  const size = overrides.size ?? 25;
  return {
    id: size * 10,
    modelId: 7,
    sizeId: size,
    size,
    code: `ACU${size}X`,
    marketStatus: null,
    retiredAt: null,
    isReference: false,
    currentSet: null,
    periods: [],
    linkedSets: [],
    waiting: [],
    canDelete: true,
    createdAt: T0,
    updatedBy: LEAD,
    updatedAt: T0,
    ...overrides,
  };
}

/** Four IDs with the numbers 1 to 4, except what is overridden. */
export const makeSet = (overrides: Partial<CatalogPeriodSetDTO> = {}): CatalogPeriodSetDTO => ({
  id: 41,
  finalisedAt: null,
  finalisedOn: null,
  changePointCounts: { test_again: 0, no_new_test: 0 },
  label: 'final',
  swIndoor: 'SW-4120',
  swOutdoor: 'SW-3301',
  eepromIndoor: 'EE-2214',
  eepromOutdoor: 'EE-1180',
  ...overrides,
});

export const makePeriod = (overrides: Partial<CatalogPeriodDTO> = {}): CatalogPeriodDTO => ({
  id: 401,
  set: makeSet(),
  validFrom: '2026-12-08',
  validTo: null,
  source: 'manual',
  import: null,
  proposal: null,
  recordedBy: LEAD,
  recordedAt: T0,
  tests: [],
  ...overrides,
});

/** RUN-<id> of project 1, tested on Dec 10, 2026 with every case OK; `place: null` = elsewhere. */
export const makeTest = (
  id: number,
  overrides: Partial<CatalogEarlierTestDTO> = {},
): CatalogEarlierTestDTO => ({
  evidenceNo: `E-${id}`,
  runCode: `RUN-${id}`,
  testedOn: '2026-12-10',
  suite: 'App control',
  state: 'done',
  cases: 0,
  appVersion: { name: '1.1.8', testBuild: false },
  asDevelop: false,
  place: { projectId: 1, projectKey: 'DEMO', planId: 3, planDocNo: '26TR-01', runId: id },
  ...overrides,
});

/** A class with its periods, newest first; the first without an end is the current set. */
export const makeClassWithSets = (
  periods: CatalogPeriodDTO[],
  overrides: Partial<CatalogClassDTO> = {},
): CatalogClassDTO =>
  makeClass({
    periods,
    currentSet: periods.find((p) => p.validTo === null)?.set ?? null,
    canDelete: periods.length === 0,
    ...overrides,
  });

export const makeSetClass = (overrides: Partial<CatalogSetClassDTO> = {}): CatalogSetClassDTO => {
  const size = overrides.size ?? 25;
  return {
    id: size * 10,
    code: `ACU${size}X`,
    size,
    modelId: 7,
    modelCode: 'ACU**X',
    retired: false,
    ...overrides,
  };
};

export const makeSetDetail = (
  overrides: Partial<CatalogSetDetailDTO> = {},
): CatalogSetDetailDTO => ({
  id: 41,
  label: 'final',
  swIndoor: 'SW-4120',
  swOutdoor: 'SW-3301',
  eepromIndoor: 'EE-2214',
  eepromOutdoor: 'EE-1180',
  currentClasses: [makeSetClass()],
  pastClasses: [],
  runs: [],
  finalisedAt: null,
  finalisedBy: null,
  changePoints: [],
  updatedAt: T0,
  ...overrides,
});

/** "Eco can now be switched on from the app", to be tested again via app. */
export const makePoint = (
  overrides: Partial<CatalogChangePointDTO> = {},
): CatalogChangePointDTO => ({
  id: 1,
  text: 'Eco can now be switched on from the app.',
  decision: 'test_again',
  reason: 'The app sends a new command.',
  functions: [
    {
      functionId: 1,
      name: 'Eco',
      nameTh: 'ประหยัดพลังงาน',
      groupName: 'Comfort',
      retired: false,
      controlPaths: ['app'],
    },
  ],
  decidedBy: LEAD,
  decidedAt: T0,
  ...overrides,
});

export function makeModel(overrides: Partial<CatalogModelDetailDTO> = {}): CatalogModelDetailDTO {
  const classes = overrides.classes ?? [makeClass(), makeClass({ size: 60, marketStatus: 'new' })];
  return {
    id: 7,
    refNo: 'FAM-07',
    code: 'ACU**X',
    markets: ['TH', 'TW'],
    marketStatus: 'current',
    gen: 'Gen 4',
    remark: null,
    fitment: 'unknown',
    remoteCode: null,
    manualUrl: null,
    workbookSwId: null,
    workbookEepromId: null,
    missingSince: null,
    appSupport: null,
    // As the API counts it: what waits under the classes.
    waiting: classes.reduce((sum, c) => sum + c.waiting.length, 0),
    runCount: 0,
    retiredAt: null,
    classes,
    createdBy: LEAD,
    createdAt: T0,
    updatedBy: LEAD,
    updatedAt: T0,
    ...overrides,
  };
}

export const makeFunction = (
  id: number,
  name: string,
  overrides: Partial<CatalogFunctionDTO> = {},
): CatalogFunctionDTO => ({
  id,
  groupName: 'Comfort',
  groupOrder: 1,
  name,
  nameTh: null,
  sortOrder: id,
  retiredAt: null,
  modelCount: 0,
  deletable: true,
  updatedAt: '2026-12-01T00:00:00.000Z',
  ...overrides,
});

export function makeEntry(overrides: Partial<CatalogHistoryEntryDTO> = {}): CatalogHistoryEntryDTO {
  return {
    id: 1,
    operationId: 'op-1',
    modelId: 7,
    modelCode: 'ACU**X',
    classId: null,
    entityType: 'model',
    entityId: 7,
    size: null,
    action: 'updated',
    before: { marketStatus: 'new' },
    after: { marketStatus: 'current' },
    reason: null,
    source: 'manual',
    import: null,
    proposal: null,
    user: LEAD,
    at: '2026-12-15T05:20:00.000Z',
    ...overrides,
  };
}

export const makeVersion = (
  id: number,
  name: string,
  overrides: Partial<AppVersionDTO> = {},
): AppVersionDTO => ({
  id,
  name,
  targetOn: '2027-01-20',
  releasedOn: null,
  retired: false,
  note: null,
  retiredAt: null,
  supportedModels: 0,
  plannedModels: 0,
  serverModels: 0,
  releases: 0,
  used: false,
  updatedAt: T0,
  ...overrides,
});

export const makeSupport = (
  status: CatalogAppStatus,
  version: AppVersionRefDTO | null = null,
  updatedAt = T0,
): CatalogAppSupportDTO => ({ status, version, updatedAt });

type SupportSide = [CatalogAppStatus, { id: number; name: string } | null] | null;

const supportValues = (side: SupportSide) =>
  appSupportHistoryValues(side && { status: side[0], version: side[1] });

/** A change of the app support of model 7, on the day `id` of December 2026 unless told. */
export const makeSupportEntry = (
  id: number,
  before: SupportSide,
  after: SupportSide,
  overrides: Partial<CatalogHistoryEntryDTO> = {},
): CatalogHistoryEntryDTO =>
  makeEntry({
    id,
    operationId: `app-${id}`,
    entityType: 'app_support',
    action: before ? (after ? 'updated' : 'deleted') : 'created',
    before: supportValues(before),
    after: supportValues(after),
    at: `2026-12-${String(id).padStart(2, '0')}T05:00:00.000Z`,
    ...overrides,
  });

/** "Air card", id 1, unless told. */
export const makeFeature = (
  overrides: Partial<CatalogServerFeatureDTO> = {},
): CatalogServerFeatureDTO => ({
  id: 1,
  name: 'Air card',
  nameTh: 'แอร์การ์ด',
  retiredAt: null,
  modelCount: 0,
  deletable: true,
  updatedAt: T0,
  ...overrides,
});

/** A value of feature 1 for one class: on from a version, `null` in every version, or off. */
export const makeServerValue = (
  classId: number,
  from: AppVersionRefDTO | null | 'off',
  overrides: Partial<CatalogServerValueDTO> = {},
): CatalogServerValueDTO => ({
  classId,
  featureId: 1,
  market: '',
  enabled: from !== 'off',
  version: from === 'off' ? null : from,
  updatedAt: T0,
  updatedBy: LEAD,
  ...overrides,
});

type ServerSide = { id: number; name: string } | null | 'off' | 'nothing';

/** A row of a changed value of "Air card"; what is not told of it is for class 25, all markets. */
export function makeServerEntry(
  id: number,
  before: ServerSide,
  after: ServerSide,
  {
    size = 25,
    market = '',
    feature = 'Air card',
    ...overrides
  }: Partial<Omit<CatalogHistoryEntryDTO, 'before' | 'after' | 'size'>> & {
    size?: number;
    market?: string;
    feature?: string;
  } = {},
): CatalogHistoryEntryDTO {
  const values = (side: ServerSide) =>
    serverValueHistoryValues(
      { featureName: feature, size, market },
      side === 'nothing'
        ? null
        : { enabled: side !== 'off', version: side === 'off' ? null : side },
    );
  return makeEntry({
    id,
    entityType: 'server_value',
    entityId: 1,
    classId: size * 10,
    size,
    action: before === 'nothing' ? 'created' : after === 'nothing' ? 'deleted' : 'updated',
    before: values(before),
    after: values(after),
    ...overrides,
  });
}

/** What a member of the server team without a project gets from `/auth/me`. */
export const serverTeamAuth = () => {
  const user = makeUser({ id: 8, username: 'demo.server', isServerTeam: true });
  return {
    user,
    me: {
      ...makeAuth({ user }).me!,
      memberships: [],
      catalog: { read: true, edit: false, editServerFeatures: true, propose: false },
    },
  };
};

export const TESTER = userRef(6, 'Demo Tester');

/** Evidence as a member of the project of RUN-9 sees it. */
export const makeEvidence = (overrides: Partial<CatalogEvidenceDTO> = {}): CatalogEvidenceDTO => ({
  evidenceNo: 'E-1009',
  runCode: 'RUN-9',
  testedOn: '2026-12-10',
  appVersion: { name: '1.1.8', testBuild: true },
  runDeleted: false,
  place: {
    projectId: 3,
    projectKey: 'ACS',
    planId: 12,
    planDocNo: '26TR-TEAM-12-001',
    runId: 1009,
    environment: [{ label: 'Wi-Fi adapter', value: 'Gen 4, firmware 3.6.0' }],
  },
  ...overrides,
});

/** What everybody else sees of a run of another project. */
export const HIDDEN_SENDER = {
  senderHidden: true,
  createdBy: null,
  note: null,
  evidence: makeEvidence({ place: null }),
} as const;

/** A waiting correction of class 50: EEPROM indoor EE-2261 is EE-2216. */
export function makeProposal(overrides: Partial<CatalogProposalDTO> = {}): CatalogProposalDTO {
  const recorded = makeSet({ id: 50, eepromIndoor: 'EE-2261' });
  return {
    id: 21,
    kind: 'id_correction',
    origin: 'classes',
    status: 'waiting',
    class: { ...makeSetClass({ size: 50 }), modelRefNo: 'FAM-07' },
    recorded,
    ids: { ...typedIds(recorded), eepromIndoor: 'EE-2216' },
    notRead: [],
    label: 'final',
    validFrom: null,
    senderHidden: false,
    createdBy: TESTER,
    note: 'Two digits were swapped when it was typed.',
    createdAt: '2026-12-20T05:00:00.000Z',
    own: false,
    evidence: makeEvidence(),
    runs: [],
    runLeftAt: null,
    runKeepsId: false,
    decision: null,
    updatedAt: '2026-12-20T05:00:00.000Z',
    ...overrides,
  };
}

/** A waiting first set of class 60, read in RUN-18; EEPROM outdoor was not read. */
export const makeNewSetProposal = (
  overrides: Partial<CatalogProposalDTO> = {},
): CatalogProposalDTO =>
  makeProposal({
    id: 22,
    kind: 'new_configuration',
    class: { ...makeSetClass({ size: 60 }), modelRefNo: 'FAM-07' },
    recorded: null,
    ids: {
      swIndoor: 'SW-4122',
      swOutdoor: 'SW-5126',
      eepromIndoor: 'EE-2218',
      eepromOutdoor: '',
    },
    notRead: ['eepromOutdoor'],
    label: 'develop',
    validFrom: '2026-12-19',
    note: 'Read from the unit with the service tool.',
    evidence: makeEvidence({ evidenceNo: 'E-1018', runCode: 'RUN-18', testedOn: '2026-12-19' }),
    ...overrides,
  });

/** A request with what is recorded now; of a correction one period with the wrong set. */
export function makeProposalDetail(
  proposal: CatalogProposalDTO = makeProposal(),
  overrides: Partial<CatalogProposalDetailDTO> = {},
): CatalogProposalDetailDTO {
  const { recorded } = proposal;
  return {
    ...proposal,
    currentPeriodId: recorded ? 501 : null,
    periods: recorded ? [{ id: 501, validFrom: '2026-12-08', validTo: null, set: recorded }] : [],
    wrongSet: recorded,
    linkedSets: [],
    otherClasses: [],
    wrongSetRuns: [],
    shared: false,
    existingSet: null,
    ...overrides,
  };
}
