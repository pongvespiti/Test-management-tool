import type {
  ServerClassRow,
  ServerFeatureRow,
  ServerValueRow,
} from '../../src/modules/catalog/catalog-server.queries.js';
import type { CatalogConfiguration, CatalogModel, CatalogSpec } from '@tmt/database';
import { jest } from '@jest/globals';
import {
  appVersionSortKey,
  catalogClassCode,
  catalogCodeKey,
  catalogFunctionKey,
  type CatalogAppStatus,
  type CatalogControlPath,
  type CatalogSpecValue,
} from '@tmt/shared';
import { parseDateOnly } from '../../src/common/users/user-refs.js';
import type { SupportModel } from '../../src/modules/catalog/app-support.queries.js';
import type { AppSupportRow, VersionRow } from '../../src/modules/catalog/app-version.queries.js';
import type { ChangePointRow } from '../../src/modules/catalog/catalog-change-points.queries.js';
import type { CatalogChangeRow } from '../../src/modules/catalog/catalog-change-rows.js';
import type { FunctionRow } from '../../src/modules/catalog/catalog-function.queries.js';
import type { CatalogHistoryService } from '../../src/modules/catalog/catalog-history.service.js';
import type {
  CatalogReader,
  CatalogReaderService,
} from '../../src/modules/catalog/catalog-reader.service.js';
import type {
  ClassOfModelRow,
  ModelDetailRow,
  PeriodRow,
  SizeRow,
} from '../../src/modules/catalog/catalog.queries.js';

const T0 = new Date('2026-01-15T08:00:00.000Z');

const AUDIT = { createdById: 1, updatedById: 1, createdAt: T0, updatedAt: T0 };
const BOB = { id: 2, username: 'bob', displayName: 'Bob' };

/** A person who decides requests and is a member of no project. */
export const catalogReader = (overrides: Partial<CatalogReader> = {}): CatalogReader => ({
  userId: 1,
  isAdmin: false,
  edit: true,
  projectIds: new Set(),
  timeZone: 'Asia/Bangkok',
  ...overrides,
});

export const catalogReadersMock = (reader = catalogReader()): CatalogReaderService =>
  ({ of: () => Promise.resolve(reader) }) as unknown as CatalogReaderService;

export function catalogSizeRow(size: number, overrides: Partial<SizeRow> = {}): SizeRow {
  return {
    id: size * 10,
    size,
    sortOrder: 0,
    retiredAt: null,
    ...AUDIT,
    _count: { classes: 0 },
    ...overrides,
  };
}

/** Model 1, `ACU**X`, last changed by Bob, with a class for each size; its id is the size. */
export function catalogModelRow(
  overrides: Partial<CatalogModel> = {},
  sizes: number[] = [],
): ModelDetailRow {
  const code = overrides.code ?? 'ACU**X';
  return {
    id: 1,
    refNo: 7,
    code,
    codeKey: catalogCodeKey(code),
    markets: ['TH'],
    marketStatus: 'current',
    gen: 'G1',
    remark: null,
    fitment: 'unknown',
    remoteCode: null,
    manualUrl: null,
    workbookSwId: null,
    workbookEepromId: null,
    workbookFields: null,
    missingSinceImportId: null,
    missingSinceImport: null,
    appSupport: null,
    retiredAt: null,
    ...AUDIT,
    createdBy: null,
    updatedBy: BOB,
    ...overrides,
    classes: sizes.map((size) => catalogClassRow(size, {}, code)),
  };
}

export function catalogClassRow(
  size: number,
  overrides: Partial<ClassOfModelRow> = {},
  modelCode = 'ACU**X',
): ClassOfModelRow {
  const code = catalogClassCode(modelCode, size);
  return {
    id: size,
    modelId: 1,
    sizeId: size * 10,
    code,
    codeKey: catalogCodeKey(code),
    marketStatus: null,
    isReference: false,
    retiredAt: null,
    ...AUDIT,
    size: { size },
    model: { code: modelCode, retiredAt: null },
    periods: [],
    proposals: [],
    runs: [],
    _count: { proposals: 0, runs: 0 },
    updatedBy: BOB,
    ...overrides,
  };
}

/** A set with only an indoor SW, `SW-<id>`. */
export function catalogSetRow(
  id: number,
  overrides: Partial<CatalogConfiguration> = {},
): CatalogConfiguration {
  return {
    id,
    swIndoor: `SW-${id}`,
    swOutdoor: '',
    eepromIndoor: '',
    eepromOutdoor: '',
    label: 'develop',
    finalisedAt: null,
    finalisedById: null,
    correctedToId: null,
    ...AUDIT,
    ...overrides,
  };
}

/** A period of class 25 with `catalogSetRow(setId)`; dates are `YYYY-MM-DD`. */
export function catalogPeriodRow(
  id: number,
  setId: number,
  validFrom: string | null,
  validTo: string | null = null,
): PeriodRow {
  return {
    id,
    classId: 25,
    configurationId: setId,
    validFrom: parseDateOnly(validFrom)!,
    validTo: parseDateOnly(validTo)!,
    source: 'manual',
    importId: null,
    import: null,
    proposalId: null,
    proposal: null,
    ...AUDIT,
    createdBy: BOB,
    configuration: { ...catalogSetRow(setId), changePoints: [] },
  };
}

/** Function `id` of group `Comfort`, named `F<id>`, at place `id`, with nothing that uses it. */
export function catalogFunctionRow(id: number, overrides: Partial<FunctionRow> = {}): FunctionRow {
  const groupName = overrides.groupName ?? 'Comfort';
  const name = overrides.name ?? `F${id}`;
  return {
    id,
    groupName,
    groupOrder: 1,
    name,
    nameTh: null,
    nameKey: catalogFunctionKey(groupName, name),
    sortOrder: id,
    retiredAt: null,
    ...AUDIT,
    specs: [],
    changePoints: [],
    _count: { headers: 0 },
    updatedBy: BOB,
    ...overrides,
  };
}

/** Point `id` at place `id`: App of `functions` (see `catalogFunctionRow`), decided by Bob. */
export function catalogChangePointRow(
  id: number,
  functions: readonly FunctionRow[] = [],
  overrides: Partial<ChangePointRow> = {},
): ChangePointRow {
  return {
    id,
    configurationId: 2,
    text: `Change ${id}`,
    decision: 'test_again',
    reason: `Reason ${id}`,
    sortOrder: id,
    decidedById: BOB.id,
    decidedBy: BOB,
    decidedAt: T0,
    withdrawnAt: null,
    ...AUDIT,
    functions: functions.map((fn) => ({
      changePointId: id,
      functionId: fn.id,
      controlPath: 'app',
      function: fn,
    })),
    ...overrides,
  };
}

/** A stored spec value of model 1, typed by hand by Bob. */
export function catalogSpecRow(
  id: number,
  functionId: number,
  controlPath: CatalogControlPath,
  value: CatalogSpecValue,
  overrides: Partial<CatalogSpec> = {},
): CatalogSpec & { updatedBy: typeof BOB } {
  return {
    id,
    modelId: 1,
    controlPath,
    functionId,
    value,
    workbookValue: null,
    source: 'manual',
    ...AUDIT,
    updatedBy: BOB,
    ...overrides,
  };
}

interface CatalogHistoryMock {
  history: CatalogHistoryService;
  recordChange: jest.Mock<CatalogHistoryService['recordChange']>;
  recordImport: jest.Mock<CatalogHistoryService['recordImport']>;
  /** User, summary and rows of the only change recorded. */
  recorded(): { userId: number; summary: string; rows: readonly CatalogChangeRow[] };
}

/** A history service that records its calls. */
export function catalogHistoryMock(): CatalogHistoryMock {
  const recordChange = jest
    .fn<CatalogHistoryService['recordChange']>()
    .mockResolvedValue(undefined);
  const recordImport = jest
    .fn<CatalogHistoryService['recordImport']>()
    .mockResolvedValue(undefined);
  return {
    history: { recordChange, recordImport } as unknown as CatalogHistoryService,
    recordChange,
    recordImport,
    recorded: () => {
      if (recordChange.mock.calls.length !== 1) {
        throw new Error(`${recordChange.mock.calls.length} changes recorded, expected 1`);
      }
      const [, userId, summary, rows] = recordChange.mock.calls[0]!;
      return { userId, summary, rows };
    },
  };
}

/** Version `id`, named `name`, not released, with nothing that uses it; changed by Bob. */
export function appVersionRow(
  id: number,
  name: string,
  overrides: Partial<VersionRow> = {},
): VersionRow {
  return {
    id,
    name,
    sortKey: appVersionSortKey(name),
    targetOn: parseDateOnly('2027-03-31')!,
    releasedOn: null,
    note: null,
    retiredAt: null,
    ...AUDIT,
    updatedBy: BOB,
    sinceSupports: [],
    plannedSupports: [],
    serverStarts: [],
    _count: { releases: 0 },
    ...overrides,
  };
}

/** The app support of model `modelId`: since or for `version`, by its status. */
export function appSupportRow(
  modelId: number,
  status: CatalogAppStatus,
  version: VersionRow | null = null,
): AppSupportRow {
  const since = status === 'supported' ? version : null;
  const planned = status === 'planned' ? version : null;
  return {
    id: modelId * 100,
    modelId,
    status,
    sinceVersionId: since?.id ?? null,
    plannedVersionId: planned?.id ?? null,
    ...AUDIT,
    sinceVersion: since,
    plannedVersion: planned,
  };
}

/** A model of an app support save. */
export function supportModelRow(
  id: number,
  appSupport: AppSupportRow | null = null,
  overrides: Partial<SupportModel> = {},
): SupportModel {
  return { id, code: `ACU**${id}`, retiredAt: null, createdAt: T0, appSupport, ...overrides };
}

/** Server feature `F<id>` in use at place `id`, without a value; changed by Bob. */
export function serverFeatureRow(
  id: number,
  overrides: Partial<ServerFeatureRow> = {},
): ServerFeatureRow {
  return {
    id,
    name: `F${id}`,
    nameTh: null,
    nameKey: `f${id}`,
    sortOrder: id,
    retiredAt: null,
    ...AUDIT,
    updatedBy: BOB,
    values: [],
    ...overrides,
  };
}

/** Class `size` of ACU**X (its id is its size), as a save of server values reads it. */
export function serverClassRow(
  size: number,
  {
    model,
    ...overrides
  }: Partial<Omit<ServerClassRow, 'model'>> & {
    model?: Partial<ServerClassRow['model']>;
  } = {},
): ServerClassRow {
  return {
    id: size,
    modelId: 1,
    code: `ACU${size}X`,
    retiredAt: null,
    createdAt: AUDIT.createdAt,
    size: { size },
    model: { code: 'ACU**X', markets: ['TH', 'TW'], retiredAt: null, ...model },
    ...overrides,
  };
}

/** A value of class `classId`: on in every version, changed by Bob. */
export function serverValueRow(
  classId: number,
  overrides: Partial<ServerValueRow> = {},
): ServerValueRow {
  return {
    id: classId * 100,
    classId,
    featureId: 1,
    market: '',
    enabled: true,
    fromVersionId: null,
    ...AUDIT,
    fromVersion: null,
    updatedBy: BOB,
    ...overrides,
  };
}
