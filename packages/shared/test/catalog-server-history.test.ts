import { describe, expect, it } from '@jest/globals';
import {
  catalogChangeCount,
  catalogHistoryOfView,
  catalogHistoryQuerySchema,
  catalogHistoryViewOf,
  serverFeatureHistoryChanges,
  serverFeatureRetiredChange,
  serverHistoryLines,
  serverValueHistoryValues,
  type CatalogHistoryEntryDTO,
} from '../src';
import { V117, V118 } from './catalog-server-helpers';

let id = 0;
const entry = (over: Partial<CatalogHistoryEntryDTO>): CatalogHistoryEntryDTO => ({
  id: ++id,
  operationId: 'op',
  modelId: 1,
  modelCode: 'ACU**X',
  classId: null,
  entityType: 'model',
  entityId: 1,
  size: null,
  action: 'updated',
  before: null,
  after: null,
  reason: null,
  source: 'manual',
  import: null,
  proposal: null,
  user: null,
  at: '2026-12-28T00:00:00.000Z',
  ...over,
});

const about = (size: number, market = '') => ({ featureName: 'Air card', size, market });
const on8 = { enabled: true, version: V118 };
const value = (size: number, market = '', before: typeof on8 | null = null, featureId = 2) =>
  entry({
    entityType: 'server_value',
    entityId: featureId,
    size,
    before: serverValueHistoryValues(about(size, market), before),
    after: serverValueHistoryValues(about(size, market), on8),
  });

describe('history of a server value', () => {
  it('holds copies, and null for Not recorded', () => {
    expect(serverValueHistoryValues(about(25, 'TW'), { enabled: true, version: V117 })).toEqual({
      featureName: 'Air card',
      size: 25,
      market: 'TW',
      enabled: true,
      fromVersion: { id: 7, name: '1.1.7', sortKey: '0001.0001.0007.0000' },
    });
    expect(serverValueHistoryValues(about(25), null)).toBeNull();
    expect(serverValueHistoryValues(about(25), { enabled: false, version: null })).toMatchObject({
      enabled: false,
      fromVersion: null,
    });
  });

  it('joins the classes with the same feature, market, before and after', () => {
    const rows = [value(35), value(25), value(50, '', { enabled: true, version: V117 })];
    const lines = serverHistoryLines([...rows, value(25, 'TW'), value(25, '', null, 9), entry({})]);
    expect(lines.map((l) => [l.featureId, l.market, l.sizes])).toEqual([
      [2, '', [25, 35]],
      [2, '', [50]],
      [2, 'TW', [25]],
      [9, '', [25]],
    ]);
    expect(lines[0]).toMatchObject({ featureName: 'Air card', before: null });
  });

  it('orders the lines by class, whatever order they were saved in', () => {
    const lines = serverHistoryLines([
      value(60),
      value(35, 'TW'),
      value(25, '', { enabled: true, version: V117 }),
      value(25, 'TW', { enabled: true, version: V117 }),
      value(20, '', null, 9),
    ]);
    // The features as they were saved; for each first the values for all markets.
    expect(lines.map((l) => [l.featureId, l.market, l.sizes])).toEqual([
      [2, '', [25]],
      [2, '', [60]],
      [2, 'TW', [25]],
      [2, 'TW', [35]],
      [9, '', [20]],
    ]);
  });

  it('does not join classes of two models', () => {
    expect(serverHistoryLines([value(25), { ...value(35), modelCode: 'ACK**D' }])).toHaveLength(2);
  });

  it('reads the market and size of a cleared value from before', () => {
    const cleared = entry({
      entityType: 'server_value',
      action: 'deleted',
      before: serverValueHistoryValues(about(25, 'TW'), on8),
    });
    expect(serverHistoryLines([cleared])).toMatchObject([
      { market: 'TW', sizes: [25], after: null },
    ]);
  });
});

describe('history of a server feature', () => {
  it('has a row per changed name, each naming the feature', () => {
    const now = { name: 'Service request', nameTh: null };
    expect(serverFeatureHistoryChanges(now, { name: 'Service linkage', nameTh: 'บริการ' })).toEqual(
      [
        { before: { featureName: 'Service request' }, after: { featureName: 'Service linkage' } },
        {
          before: { featureName: 'Service linkage', featureNameTh: null },
          after: { featureName: 'Service linkage', featureNameTh: 'บริการ' },
        },
      ],
    );
    expect(serverFeatureHistoryChanges(now, { name: now.name, nameTh: null })).toEqual([]);
    expect(serverFeatureRetiredChange('Air card', true)).toEqual({
      before: { featureName: 'Air card', retired: false },
      after: { featureName: 'Air card', retired: true },
    });
  });

  it('both kinds of rows can be asked for', () => {
    for (const entityType of ['server_feature', 'server_value']) {
      expect(catalogHistoryQuerySchema.safeParse({ entityType }).success).toBe(true);
    }
  });
});

describe('the quick views of the History tab', () => {
  it.each<[Partial<CatalogHistoryEntryDTO>, string | null]>([
    [{ entityType: 'class', action: 'recorded' }, 'sets'],
    [{ entityType: 'class', action: 'corrected' }, 'sets'],
    [{ entityType: 'configuration', action: 'points_changed' }, 'sets'],
    [{ entityType: 'configuration', action: 'finalised' }, 'sets'],
    [{ entityType: 'app_support', action: 'confirmed' }, 'app'],
    [{ entityType: 'server_value', action: 'deleted' }, 'server'],
    [{ entityType: 'spec' }, 'spec'],
    [{ after: { marketStatus: 'current' } }, 'market'],
    [{ entityType: 'class', after: { marketStatus: null } }, 'market'],
    [{ entityType: 'class', action: 'created', after: { marketStatus: 'new' } }, null],
    [{ action: 'created', after: { marketStatus: 'new' } }, null],
    [{ after: { gen: 'G2' } }, null],
    [{ action: 'retired' }, null],
    [{ entityType: 'server_feature' }, null],
    [{ entityType: 'proposal', action: 'proposed' }, 'sets'],
    [{ entityType: 'proposal', action: 'withdrawn' }, 'sets'],
  ])('%j is in %s', (row, view) => {
    expect(catalogHistoryViewOf(entry(row))).toBe(view);
  });

  it('gives a view only its rows, and All every row', () => {
    const rows = [entry({ after: { marketStatus: 'new' } }), entry({ after: { gen: 'G2' } })];
    expect(catalogHistoryOfView(rows, 'market')).toEqual([rows[0]]);
    expect(catalogHistoryOfView(rows, 'all')).toEqual(rows);
  });

  it('counts changes, not rows', () => {
    const set = { entityType: 'configuration', action: 'finalised', entityId: 4 } as const;
    const eight = [18, 20, 22, 25, 35, 50, 60, 71].map((size) => value(size));
    expect(catalogChangeCount(eight)).toBe(1);
    expect(catalogChangeCount([...eight, value(25, 'TW')])).toBe(2);
    expect(catalogChangeCount([entry(set), entry(set)])).toBe(1);
    expect(catalogChangeCount([entry({}), entry({})])).toBe(2);
    expect(catalogChangeCount([])).toBe(0);
  });
});
