/** Sample catalog records (not shipped: only `*.test.ts(x)` files import this module). */
import { jest } from '@jest/globals';
import type {
  CatalogChangePointDTO,
  CatalogClassDTO,
  CatalogFunctionDTO,
  CatalogHistoryEntryDTO,
  CatalogModelDetailDTO,
  CatalogPeriodDTO,
  CatalogPeriodSetDTO,
  CatalogSetClassDTO,
  CatalogSetDetailDTO,
  CatalogSizeDTO,
} from '@tmt/shared';
import { userRef } from '@/features/cases/test-utils';
import { makeAuth, makeUser } from '@/test/render';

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

/** What a lead or manager of any project gets from `/auth/me`. */
export const editorAuth = () => {
  const user = makeUser();
  return { user, me: { ...makeAuth({ user }).me!, catalog: { read: true, edit: true } } };
};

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
  recordedBy: LEAD,
  recordedAt: T0,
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
    retiredAt: null,
    classes: [makeClass(), makeClass({ size: 60, marketStatus: 'new' })],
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
    user: LEAD,
    at: '2026-12-15T05:20:00.000Z',
    ...overrides,
  };
}
