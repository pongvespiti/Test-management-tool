import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_LIMITS,
  catalogHistoryQuerySchema,
  createCatalogClassSchema,
  createCatalogModelSchema,
  createCatalogSizeSchema,
  updateCatalogClassSchema,
  updateCatalogModelSchema,
} from '../src';

const model = { code: 'acu**x', markets: ['vn', 'TH'], marketStatus: 'current', gen: ' Gen 4 ' };
const updatedAt = '2026-12-22T08:00:00.000Z';

describe('createCatalogModelSchema', () => {
  it('stores the normal form and needs no classes', () => {
    expect(createCatalogModelSchema.parse(model)).toEqual({
      code: 'ACU**X',
      markets: ['TH', 'VN'],
      marketStatus: 'current',
      gen: 'Gen 4',
      sizeIds: [],
    });
  });

  it.each([
    ['a code without stars', { code: 'ACU25X' }],
    ['a code that is too long', { code: `${'A'.repeat(CATALOG_LIMITS.maxModelCode)}**` }],
    ['no market', { markets: [] }],
    ['a market twice', { markets: ['TH', 'th'] }],
    ['a market with a dash', { markets: ['T-H'] }],
    ['an unknown status', { marketStatus: 'sold' }],
    ['no gen', { gen: ' ' }],
    ['a class twice', { sizeIds: [1, 1] }],
  ])('refuses %s', (_name, change) => {
    expect(createCatalogModelSchema.safeParse({ ...model, ...change }).success).toBe(false);
  });
});

describe('catalog changes', () => {
  it('a model change needs updatedAt and something to change', () => {
    expect(updateCatalogModelSchema.parse({ updatedAt, remark: '' })).toEqual({
      updatedAt,
      remark: null,
    });
    expect(updateCatalogModelSchema.safeParse({ updatedAt }).success).toBe(false);
    expect(updateCatalogModelSchema.safeParse({ gen: 'Gen 5' }).success).toBe(false);
  });

  it('a class can go back to the status of the model, which is not the same as no change', () => {
    expect(updateCatalogClassSchema.parse({ updatedAt, marketStatus: null }).marketStatus).toBe(
      null,
    );
    expect(updateCatalogClassSchema.safeParse({ updatedAt }).success).toBe(false);
  });

  it('a new class follows the model unless a status is sent', () => {
    expect(createCatalogClassSchema.parse({ sizeId: 3 })).toEqual({
      sizeId: 3,
      marketStatus: null,
    });
  });

  it('a size is a whole number within the limits', () => {
    const ok = (size: unknown) => createCatalogSizeSchema.safeParse({ size }).success;
    expect([CATALOG_LIMITS.minSize, 25, CATALOG_LIMITS.maxSize].every(ok)).toBe(true);
    expect([0, 25.5, '25', CATALOG_LIMITS.maxSize + 1].some(ok)).toBe(false);
  });

  it('each history filter works alone', () => {
    expect(catalogHistoryQuerySchema.parse({})).toEqual({});
    expect(catalogHistoryQuerySchema.parse({ modelId: '7' })).toEqual({ modelId: 7 });
    expect(catalogHistoryQuerySchema.parse({ entityType: 'size' })).toEqual({ entityType: 'size' });
    expect(catalogHistoryQuerySchema.parse({ entityId: '2' })).toEqual({ entityId: 2 });
  });
});
