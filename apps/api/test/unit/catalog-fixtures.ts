import type { CatalogConfiguration, CatalogModel } from '@tmt/database';
import { jest } from '@jest/globals';
import { catalogClassCode, catalogCodeKey } from '@tmt/shared';
import { parseDateOnly } from '../../src/common/users/user-refs.js';
import type { CatalogChangeRow } from '../../src/modules/catalog/catalog-change-rows.js';
import type { CatalogHistoryService } from '../../src/modules/catalog/catalog-history.service.js';
import type {
  ClassOfModelRow,
  ModelDetailRow,
  PeriodRow,
  SizeRow,
} from '../../src/modules/catalog/catalog.queries.js';

const T0 = new Date('2026-01-15T08:00:00.000Z');

const AUDIT = { createdById: 1, updatedById: 1, createdAt: T0, updatedAt: T0 };
const BOB = { id: 2, username: 'bob', displayName: 'Bob' };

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
    retiredAt: null,
    ...AUDIT,
    size: { size },
    model: { code: modelCode, retiredAt: null },
    periods: [],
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
    ...AUDIT,
    createdBy: BOB,
    configuration: catalogSetRow(setId),
  };
}

interface CatalogHistoryMock {
  history: CatalogHistoryService;
  recordChange: jest.Mock<CatalogHistoryService['recordChange']>;
  /** User, summary and rows of the only change recorded. */
  recorded(): { userId: number; summary: string; rows: readonly CatalogChangeRow[] };
}

/** A history service that records its calls. */
export function catalogHistoryMock(): CatalogHistoryMock {
  const recordChange = jest
    .fn<CatalogHistoryService['recordChange']>()
    .mockResolvedValue(undefined);
  return {
    history: { recordChange } as unknown as CatalogHistoryService,
    recordChange,
    recorded: () => {
      if (recordChange.mock.calls.length !== 1) {
        throw new Error(`${recordChange.mock.calls.length} changes recorded, expected 1`);
      }
      const [, userId, summary, rows] = recordChange.mock.calls[0]!;
      return { userId, summary, rows };
    },
  };
}
