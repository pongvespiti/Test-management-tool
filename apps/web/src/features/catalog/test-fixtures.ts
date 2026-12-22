/** Sample catalog records (not shipped: only `*.test.ts(x)` files import this module). */
import type {
  CatalogClassDTO,
  CatalogHistoryEntryDTO,
  CatalogModelDetailDTO,
  CatalogSizeDTO,
} from '@tmt/shared';
import { userRef } from '@/features/cases/test-utils';
import { makeAuth, makeUser } from '@/test/render';

const T0 = '2026-12-01T03:00:00.000Z';
export const LEAD = userRef(5, 'Demo Lead');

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
    currentSet: null,
    periods: [],
    createdAt: T0,
    updatedBy: LEAD,
    updatedAt: T0,
    ...overrides,
  };
}

export function makeModel(overrides: Partial<CatalogModelDetailDTO> = {}): CatalogModelDetailDTO {
  return {
    id: 7,
    refNo: 'FAM-07',
    code: 'ACU**X',
    markets: ['TH', 'TW'],
    marketStatus: 'current',
    gen: 'Gen 4',
    remark: null,
    retiredAt: null,
    classes: [makeClass(), makeClass({ size: 60, marketStatus: 'new' })],
    createdBy: LEAD,
    createdAt: T0,
    updatedBy: LEAD,
    updatedAt: T0,
    ...overrides,
  };
}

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
    user: LEAD,
    at: '2026-12-15T05:20:00.000Z',
    ...overrides,
  };
}
