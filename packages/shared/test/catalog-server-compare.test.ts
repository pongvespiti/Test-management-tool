import { describe, expect, it } from '@jest/globals';
import {
  compareServerFeature,
  DEFAULT_CATALOG_MODEL_FILTER,
  filterCatalogModels,
  catalogQuickViewCounts,
  serverCompareContext,
  serverContext,
  serverFeatureCounts,
  serverPlace,
  serverSummary,
  type CatalogFilterRow,
  type CatalogServerPlace,
} from '../src';
import { FEATURE, model, say, V117, V118, V119, values, VERSIONS } from './catalog-server-helpers';

type Values = Parameters<typeof values>[0];
const NOW = serverContext(VERSIONS);
const TWO = model(['TH', 'TW'], [25, 35]);

describe('server features on AC models', () => {
  const place = (wanted: Values, m = TWO) =>
    serverPlace(serverSummary(m, FEATURE, values(wanted), NOW));

  it.each<[string, Values, CatalogServerPlace | null]>([
    ['on everywhere', { 25: V117, 35: V117 }, 'on'],
    ['live in a part of the classes', { 25: V117, 35: 'off' }, 'on'],
    ['live in one market', { '25 TH': 'every', '35 TH': V118 }, 'on'],
    ['nothing live yet', { 25: V118, 35: V119 }, 'will_be_on'],
    ['a part that is not live yet', { '25 TH': V118 }, 'will_be_on'],
    ['off', { 25: 'off', 35: 'off' }, 'off'],
    ['off and nothing', { 25: 'off' }, 'not_recorded'],
    ['nothing', {}, 'not_recorded'],
  ])('%s', (_what, wanted, expected) => {
    expect(place(wanted)).toBe(expected);
  });

  it('a model without a class in use has no place and no counts', () => {
    const empty = model(['TH'], [], [25]);
    expect(place({ 25: V117 }, empty)).toBeNull();
    expect(serverFeatureCounts(empty, [{ id: FEATURE }], [], NOW)).toBeNull();
  });

  it('counts each feature once', () => {
    const all = [
      ...values({ 25: V117, 35: V117 }, 1),
      ...values({ 25: V117 }, 2),
      ...values({ 25: V119, 35: V118 }, 3),
      ...values({ 25: V118, 35: V118 }, 4),
      ...values({ 25: V119, 35: V119 }, 5),
      ...values({ 25: 'off', 35: 'off' }, 6),
    ];
    const features = [1, 2, 3, 4, 5, 6, 7].map((id) => ({ id }));
    expect(serverFeatureCounts(TWO, features, all, NOW)).toEqual({
      total: 7,
      on: [1, 2],
      onInPart: [2],
      willBeOn: [
        { version: V118, featureIds: [3, 4] },
        { version: V119, featureIds: [5] },
      ],
      off: [6],
      notRecorded: [7],
    });
  });

  describe('the filter', () => {
    const row = (code: string): CatalogFilterRow => ({
      code,
      remark: null,
      markets: ['TH'],
      gen: 'G1',
      marketStatus: 'current',
      retiredAt: null,
      appSupport: null,
      waiting: 0,
      classes: [],
    });
    const places: Record<string, CatalogServerPlace | null> = {
      'A**': 'on',
      'B**': 'off',
      'C**': null,
    };
    const rows = Object.keys(places).map(row);
    const placeOf = (m: CatalogFilterRow, featureId: number) =>
      featureId === 1 ? places[m.code]! : 'not_recorded';
    const filter = (featureId: number, wanted: CatalogServerPlace[]) => ({
      ...DEFAULT_CATALOG_MODEL_FILTER,
      server: { featureId, places: wanted },
    });
    const codes = (featureId: number, wanted: CatalogServerPlace[]) =>
      filterCatalogModels(rows, filter(featureId, wanted), placeOf).map((m) => m.code);

    it('keeps the models in one of the places of the feature', () => {
      expect(codes(1, ['on'])).toEqual(['A**']);
      expect(codes(1, ['on', 'off'])).toEqual(['A**', 'B**']);
      expect(codes(2, ['not_recorded'])).toEqual(['A**', 'B**', 'C**']);
      expect(catalogQuickViewCounts(rows, filter(1, ['off']), placeOf).all).toBe(1);
    });

    it('a model without a place fits none, and no place is no filter', () => {
      expect(codes(1, ['on', 'will_be_on', 'off', 'not_recorded'])).toEqual(['A**', 'B**']);
      expect(codes(1, [])).toHaveLength(3);
      expect(filterCatalogModels(rows, DEFAULT_CATALOG_MODEL_FILTER)).toHaveLength(3);
    });
  });
});

describe('server features in Compare functions', () => {
  const column = (markets: string[], wanted: Values, sizes = [25]) => ({
    model: model(markets, sizes),
    values: values(wanted),
  });
  const compare = (
    columns: ReturnType<typeof column>[],
    context = serverCompareContext(VERSIONS),
  ) => compareServerFeature(FEATURE, columns, context);
  const at117 = serverCompareContext(VERSIONS, V117.id);

  it('market names are not compared: a TH and a VN unit with it on are the same', () => {
    const { state, cells } = compare([
      column(['TH'], { 25: V117 }),
      column(['VN'], { '25 VN': 'every' }),
    ]);
    expect(state).toBe('same');
    expect(cells.map((c) => c.value)).toEqual(['on', 'on']);
  });

  it('on from 1.1.8 against Off is the same at 1.1.7 and differs at 1.1.8', () => {
    const units = [column(['TH'], { 25: V118 }), column(['TH'], { 25: 'off' })];
    const before = compare(units, at117);
    expect(before).toMatchObject({ state: 'same', notYet: true });
    expect(before.cells.map((c) => [c.value, say(c.summary)])).toEqual([
      ['off', 'Off, on from 1.1.8'],
      ['off', 'Off'],
    ]);
    expect(compare(units)).toMatchObject({ state: 'different', notYet: false });
    expect(compare([units[1]!, units[1]!])).toMatchObject({ state: 'same', notYet: false });
  });

  it('a value missing for one market or class cannot be compared', () => {
    const on = column(['TH', 'TW'], { 25: V117 });
    const { state, cells } = compare([on, column(['TH', 'TW'], { '25 TH': V117 })]);
    expect([state, cells[1]!.value]).toEqual(['unknown', 'not_recorded']);
    expect(compare([on, column(['TH'], { 25: V117 }, [25, 35])]).state).toBe('unknown');
    expect(compare([on, column(['TH'], {}, [])]).state).toBe('unknown');
  });

  it('In part differs from On and from Off', () => {
    const part = column(['TH', 'TW'], { 25: V117, '25 TW': 'off' });
    expect(compare([part, column(['TH', 'TW'], { 25: V117 })])).toMatchObject({
      state: 'different',
      cells: [{ value: 'part' }, { value: 'on' }],
    });
    expect(compare([part, column(['TH', 'TW'], { 25: 'off' })]).state).toBe('different');
  });

  it('compares two In part values market by market when the markets are the same', () => {
    const onlyTh = column(['TH', 'TW'], { 25: V117, '25 TW': 'off' });
    const alsoTh = column(['TH', 'TW'], { '25 TH': 'every', 25: V119 });
    const onlyTw = column(['TH', 'TW'], { 25: 'off', '25 TW': V117 });
    const other = column(['TH', 'VN'], { 25: V117, '25 VN': 'off' });
    expect(compare([onlyTh, alsoTh]).state).toBe('same');
    expect(compare([onlyTh, onlyTw]).state).toBe('different');
    expect(compare([onlyTh, other]).state).toBe('unknown');
    // The classes of a model do not agree in a market.
    const mixed = column(['TH', 'TW'], { 25: V117, 35: 'off' }, [25, 35]);
    expect(compare([onlyTh, mixed]).state).toBe('unknown');
  });

  it('different wins over what cannot be compared, for any two of the columns', () => {
    const [on, off, none] = ([{ 25: V117 }, { 25: 'off' }, {}] as Values[]).map((v) =>
      column(['TH'], v),
    );
    expect(compare([none!, on!, off!]).state).toBe('different');
    expect(compare([none!, on!, on!]).state).toBe('unknown');
  });

  it('without any version only "in every version" counts as on', () => {
    const none = serverCompareContext([]);
    const units = [column(['TH'], { 25: 'every' }), column(['TH'], { 25: V118 })];
    expect(compare(units, none).cells.map((c) => c.value)).toEqual(['on', 'off']);
  });

  it('a model without markets counts as one market', () => {
    expect(compare([column([], { 25: V117 }), column(['TH'], { 25: V117 })]).state).toBe('same');
  });
});
