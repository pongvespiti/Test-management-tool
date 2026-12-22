import { describe, expect, it } from '@jest/globals';
import {
  catalogMatrixExportQuerySchema,
  createCatalogFunctionSchema,
  mergeCatalogFunctionSchema,
  updateCatalogFunctionSchema,
  updateCatalogSpecsSchema,
} from '../src';

const updatedAt = '2026-12-22T08:00:00.000Z';

describe('createCatalogFunctionSchema', () => {
  it('stores names with single spaces and no Thai name as null', () => {
    expect(
      createCatalogFunctionSchema.parse({
        groupName: ' Special   mode ',
        name: 'Eco\t mode',
        nameTh: '  ',
      }),
    ).toEqual({ groupName: 'Special mode', name: 'Eco mode', nameTh: null });
    expect(
      createCatalogFunctionSchema.parse({ groupName: 'Mode', name: 'Cool' }).nameTh,
    ).toBeNull();
  });

  it('measures the stored form', () => {
    const ok = (values: object) =>
      createCatalogFunctionSchema.safeParse({ groupName: 'Mode', name: 'Cool', ...values }).success;
    expect(ok({ name: 'x'.repeat(80), groupName: 'g'.repeat(60) })).toBe(true);
    expect(ok({ name: 'x'.repeat(81) })).toBe(false);
    expect(ok({ nameTh: 'x'.repeat(81) })).toBe(false);
    expect(ok({ groupName: 'g'.repeat(61) })).toBe(false);
    expect(ok({ name: '   ' })).toBe(false);
  });
});

describe('updateCatalogFunctionSchema', () => {
  it('needs something to change', () => {
    expect(updateCatalogFunctionSchema.safeParse({ updatedAt }).success).toBe(false);
    expect(updateCatalogFunctionSchema.parse({ move: 'up', updatedAt })).toEqual({
      move: 'up',
      updatedAt,
    });
    expect(updateCatalogFunctionSchema.parse({ nameTh: '', updatedAt }).nameTh).toBeNull();
  });
});

describe('mergeCatalogFunctionSchema', () => {
  const choice = { modelId: 1, controlPath: 'app', value: 'read_only' };

  it('has no choices unless sent, and each cell once', () => {
    expect(mergeCatalogFunctionSchema.parse({ fromId: 2 }).choices).toEqual([]);
    expect(
      mergeCatalogFunctionSchema.safeParse({ fromId: 2, choices: [choice, choice] }).success,
    ).toBe(false);
  });
});

describe('updateCatalogSpecsSchema', () => {
  const change = { functionId: 1, controlPath: 'app', value: 'read_only', seen: 'unknown' };

  it('takes each cell once and at least one', () => {
    expect(updateCatalogSpecsSchema.safeParse({ changes: [change] }).success).toBe(true);
    expect(updateCatalogSpecsSchema.safeParse({ changes: [] }).success).toBe(false);
    expect(updateCatalogSpecsSchema.safeParse({ changes: [change, change] }).success).toBe(false);
  });

  it('needs the value the person saw', () => {
    const { seen: _, ...unseen } = change;
    expect(updateCatalogSpecsSchema.safeParse({ changes: [unseen] }).success).toBe(false);
  });
});

describe('catalogMatrixExportQuerySchema', () => {
  const parse = (query: object) => catalogMatrixExportQuerySchema.parse(query);
  const ok = (query: object) => catalogMatrixExportQuerySchema.safeParse(query).success;

  it('means everything, by code, without a query', () => {
    expect(parse({})).toEqual({
      q: '',
      markets: [],
      ids: '',
      group: '',
      fq: '',
      values: [],
      sort: null,
      path: 'app',
    });
  });

  it('reads the value filters and the order as the address has them', () => {
    expect(
      parse({ markets: 'TH, VN', values: '12.remote.unknown.read_only,x.app', sort: '3.app.desc' }),
    ).toMatchObject({
      markets: ['TH', 'VN'],
      values: [{ functionId: 12, controlPath: 'remote', values: ['read_only', 'unknown'] }],
      sort: { functionId: 3, controlPath: 'app', dir: 'desc' },
    });
  });

  it('refuses texts that are too long and an unknown path', () => {
    for (const [key, length] of [
      ['q', 201],
      ['fq', 201],
      ['ids', 41],
      ['group', 61],
      ['markets', 11],
      ['values', 4001],
      ['sort', 201],
    ] as const)
      expect([key, ok({ [key]: 'x'.repeat(length) })]).toEqual([key, false]);
    expect(ok({ markets: Array.from({ length: 51 }, () => 'TH').join(',') })).toBe(false);
    expect(ok({ path: 'voice' })).toBe(false);
  });
});
