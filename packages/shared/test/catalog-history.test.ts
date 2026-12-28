import { describe, expect, it } from '@jest/globals';
import {
  catalogValueChanges,
  groupCatalogHistory,
  lastMarketStatusChange,
  type CatalogHistoryEntryDTO,
} from '../src';

const entry = (
  id: number,
  values: Partial<CatalogHistoryEntryDTO> = {},
): CatalogHistoryEntryDTO => ({
  id,
  operationId: 'op-1',
  modelId: 1,
  modelCode: 'ACU**X',
  classId: null,
  entityType: 'model',
  entityId: 1,
  size: null,
  action: 'updated',
  before: { gen: 'Gen 3' },
  after: { gen: 'Gen 4' },
  reason: null,
  source: 'manual',
  import: null,
  proposal: null,
  user: null,
  at: '2026-12-22T08:00:00.000Z',
  ...values,
});

describe('groupCatalogHistory', () => {
  it('joins the rows of one operation, also when they are apart', () => {
    const groups = groupCatalogHistory([
      entry(5, { operationId: 'op-2' }),
      entry(4),
      entry(3, { operationId: 'op-3' }),
      entry(2),
    ]);
    expect(groups.map((g) => [g.operationId, g.entries.map((e) => e.id)])).toEqual([
      ['op-2', [5]],
      ['op-1', [2, 4]],
      ['op-3', [3]],
    ]);
  });

  it('shows the reason of the group only when all rows share it', () => {
    const [same] = groupCatalogHistory([
      entry(2, { reason: 'Typo' }),
      entry(1, { reason: 'Typo' }),
    ]);
    const [mixed] = groupCatalogHistory([entry(2, { reason: 'Typo' }), entry(1)]);
    expect(same!.reason).toBe('Typo');
    expect(mixed!.reason).toBeNull();
  });

  it('has nothing to group in an empty history', () => {
    expect(groupCatalogHistory([])).toEqual([]);
  });
});

describe('catalogValueChanges', () => {
  it('gives one entry per changed value', () => {
    expect(
      catalogValueChanges(
        { code: 'ACU**X', markets: ['TH'], gen: 'Gen 3', remark: null },
        { code: 'ACU**X', markets: ['TH', 'VN'], gen: undefined, remark: 'Checked' },
      ),
    ).toEqual([
      { before: { markets: ['TH'] }, after: { markets: ['TH', 'VN'] } },
      { before: { remark: null }, after: { remark: 'Checked' } },
    ]);
  });

  it('tells "as the model" (null) from a value that was not sent', () => {
    expect(catalogValueChanges({ marketStatus: 'new' }, { marketStatus: null })).toEqual([
      { before: { marketStatus: 'new' }, after: { marketStatus: null } },
    ]);
    expect(catalogValueChanges({ marketStatus: 'new' }, {})).toEqual([]);
  });
});

describe('lastMarketStatusChange', () => {
  it('skips other values, deleted records and classes made as the model', () => {
    const status = entry(1, {
      before: { marketStatus: 'new' },
      after: { marketStatus: 'current' },
    });
    const history = [
      entry(4, { action: 'deleted', before: { marketStatus: 'new' }, after: null }),
      entry(3, { action: 'created', before: null, after: { marketStatus: null } }),
      entry(2),
      status,
    ];
    expect(lastMarketStatusChange(history)).toBe(status);
    expect(lastMarketStatusChange([entry(2)])).toBeNull();
  });

  it('counts a class that goes back to the status of the model', () => {
    const back = entry(2, { before: { marketStatus: 'new' }, after: { marketStatus: null } });
    expect(lastMarketStatusChange([back])).toBe(back);
  });
});
