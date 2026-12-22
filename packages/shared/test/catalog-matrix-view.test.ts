import { describe, expect, it } from '@jest/globals';
import {
  catalogSupportedCount,
  catalogValueCounts,
  filterCatalogByValues,
  ofKnownCatalogFunctions,
  readCatalogValueFilters,
  readCatalogValueSort,
  setCatalogValueFilter,
  sortCatalogByValue,
  writeCatalogValueFilters,
  writeCatalogValueSort,
  type CatalogControlPath,
  type CatalogSpecValue,
  type CatalogValueFilter,
} from '../src/index';

const model = (code: string, ...cells: [number, CatalogControlPath, CatalogSpecValue][]) => ({
  code,
  specs: cells.map(([functionId, controlPath, value]) => ({ functionId, controlPath, value })),
});
const models = [
  model('ACA**A', [1, 'app', 'not_supported'], [1, 'remote', 'read_write']),
  model('ACB**B', [1, 'app', 'read_write'], [2, 'app', 'read_only']),
  model('ACC**C'),
  model('ACD**D', [1, 'app', 'read_write'], [2, 'app', 'not_supported']),
];
const codes = (rows: { code: string }[]) => rows.map((r) => r.code);
const filter = (
  functionId: number,
  controlPath: CatalogControlPath,
  ...values: CatalogSpecValue[]
): CatalogValueFilter => ({ functionId, controlPath, values });

describe('value filters of the function matrix', () => {
  it('keeps the models that fit every filter; no stored value is unknown', () => {
    expect(codes(filterCatalogByValues(models, []))).toEqual(codes(models));
    const gaps = [filter(1, 'app', 'not_supported', 'unknown')];
    expect(codes(filterCatalogByValues(models, gaps))).toEqual(['ACA**A', 'ACC**C']);
    const both = [filter(1, 'app', 'read_write'), filter(2, 'app', 'not_supported')];
    expect(codes(filterCatalogByValues(models, both))).toEqual(['ACD**D']);
    expect(filterCatalogByValues(models, [filter(1, 'remote', 'read_write')])).toHaveLength(1);
  });

  it('writes and reads filters, and leaves out what makes no sense', () => {
    const filters = [
      filter(12, 'app', 'not_supported', 'unknown'),
      filter(3, 'remote', 'read_only'),
    ];
    const text = '12.app.not_supported.unknown,3.remote.read_only';
    expect(writeCatalogValueFilters(filters)).toBe(text);
    expect(readCatalogValueFilters(text)).toEqual(filters);
    expect(writeCatalogValueFilters([filter(1, 'app')])).toBeNull();
    expect(
      readCatalogValueFilters('0.app.unknown,1.web.unknown,1.app.maybe,x,,-1.app.unknown'),
    ).toEqual([]);
    expect(readCatalogValueFilters(null)).toEqual([]);
  });

  it('replaces, adds and removes the filter of one function and path', () => {
    const a = filter(1, 'app', 'unknown');
    const b = filter(1, 'remote', 'unknown');
    const next = filter(1, 'app', 'read_only');
    expect(setCatalogValueFilter([a, b], next)).toEqual([next, b]);
    expect(setCatalogValueFilter([a], b)).toEqual([a, b]);
    expect(setCatalogValueFilter([a, b], filter(1, 'app'))).toEqual([b]);
  });

  it('drops what names a function that is not there', () => {
    const items = [filter(1, 'app', 'unknown'), filter(9, 'app', 'unknown')];
    expect(ofKnownCatalogFunctions(items, [{ id: 1 }, { id: 2 }])).toEqual([items[0]]);
  });
});

describe('order and counts of the function matrix', () => {
  it('orders by the value and keeps the order by code inside one value', () => {
    const by = (dir: 'asc' | 'desc') =>
      codes(sortCatalogByValue(models, { functionId: 1, controlPath: 'app', dir }));
    expect(by('asc')).toEqual(['ACB**B', 'ACD**D', 'ACA**A', 'ACC**C']);
    expect(by('desc')).toEqual(['ACC**C', 'ACA**A', 'ACB**B', 'ACD**D']);
    expect(codes(sortCatalogByValue(models, null))).toEqual(codes(models));
  });

  it('writes and reads the order', () => {
    const sort = { functionId: 7, controlPath: 'remote', dir: 'desc' } as const;
    expect(writeCatalogValueSort(sort)).toBe('7.remote.desc');
    expect(readCatalogValueSort('7.remote.desc')).toEqual(sort);
    expect(writeCatalogValueSort(null)).toBeNull();
    expect(readCatalogValueSort('7.remote.up')).toBeNull();
    expect(readCatalogValueSort(undefined)).toBeNull();
  });

  it('counts each value per function and path', () => {
    const counts = catalogValueCounts(models, [1, 2], 'app');
    expect(counts.get(1)).toEqual({ read_write: 2, read_only: 0, not_supported: 1, unknown: 1 });
    expect(counts.get(2)).toEqual({ read_write: 0, read_only: 1, not_supported: 1, unknown: 2 });
    expect(catalogSupportedCount(counts.get(2)!)).toBe(1);
  });
});
