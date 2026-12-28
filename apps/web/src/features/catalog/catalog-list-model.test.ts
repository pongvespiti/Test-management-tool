import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_APP_NOT_SET,
  CATALOG_APP_STATUSES,
  CATALOG_MARKET_STATUSES,
  DEFAULT_CATALOG_MODEL_FILTER,
} from '@tmt/shared';
import {
  catalogFilterOf,
  catalogFilterParams,
  catalogSortOf,
  isFilteringCatalog,
  sortCatalogModels,
} from './catalog-list-model';
import { makeModel } from './test-fixtures';

const filterOf = (query: string) =>
  catalogFilterOf(
    new URLSearchParams(query),
    CATALOG_MARKET_STATUSES,
    [...CATALOG_APP_STATUSES, CATALOG_APP_NOT_SET],
    [{ id: 3 }],
  );

describe('filters in the address', () => {
  it('reads every filter and ignores a status the server does not know', () => {
    expect(
      filterOf(
        'q=acu&view=ids_missing&status=sold,current,new&market=TH,VN,TH&gen=Gen+4&retired=true&ids=+sw-41+&app=not_set,later,planned,planned',
      ),
    ).toEqual({
      ...DEFAULT_CATALOG_MODEL_FILTER,
      q: 'acu',
      view: 'ids_missing',
      marketStatuses: ['new', 'current'],
      appSupports: ['planned', 'not_set'],
      markets: ['TH', 'VN'],
      gen: 'Gen 4',
      retired: true,
      ids: 'sw-41',
    });
    // `view=new` is an address of before the statuses became a filter.
    expect(filterOf('view=new')).toEqual(DEFAULT_CATALOG_MODEL_FILTER);
  });

  it('reads one server feature with its places, and only one that is in use', () => {
    expect(filterOf('server=3:not_recorded,on,soon,on').server).toEqual({
      featureId: 3,
      places: ['on', 'not_recorded'],
    });
    for (const text of ['4:on', '3', '3:', '3:soon', ':on', 'on', ''])
      expect([text, filterOf(`server=${text}`).server]).toEqual([text, null]);
    // A page without the filter.
    expect(catalogFilterOf(new URLSearchParams('server=3:on'), []).server).toBeNull();
  });

  it('writes the server feature with its places, and nothing without a place', () => {
    expect(catalogFilterParams({ server: { featureId: 3, places: ['on', 'will_be_on'] } })).toEqual(
      { server: '3:on,will_be_on' },
    );
    expect(catalogFilterParams({ server: { featureId: 3, places: [] } })).toEqual({ server: null });
    expect(catalogFilterParams({ server: null })).toEqual({ server: null });
  });

  it('writes only what changed and removes empty values', () => {
    expect(catalogFilterParams({ markets: ['TH', 'VN'] })).toEqual({ market: 'TH,VN' });
    expect(catalogFilterParams({ view: 'ids_missing' })).toEqual({ view: 'ids_missing' });
    expect(catalogFilterParams({ marketStatuses: ['new', 'current'] })).toEqual({
      status: 'new,current',
    });
    expect(catalogFilterParams({ appSupports: ['planned', 'not_set'] })).toEqual({
      app: 'planned,not_set',
    });
    expect(catalogFilterParams({ appSupports: [] })).toEqual({ app: null });
    expect(catalogFilterParams({ marketStatuses: [] })).toEqual({ status: null });
    expect(catalogFilterParams({ view: 'all', markets: [], gen: null, retired: false })).toEqual({
      view: null,
      market: null,
      gen: null,
      retired: null,
    });
    expect(catalogFilterParams({ ids: ' SW-41 ' })).toEqual({ ids: 'SW-41' });
    expect(catalogFilterParams({ ids: '' })).toEqual({ ids: null });
    expect(catalogFilterParams({ retired: true })).toEqual({ retired: 'true' });
  });

  it('knows whether anything is filtered', () => {
    expect(isFilteringCatalog(DEFAULT_CATALOG_MODEL_FILTER)).toBe(false);
    for (const query of [
      'q=a',
      'view=ids_missing',
      'status=new',
      'app=not_set',
      'market=TH',
      'gen=Gen+4',
      'retired=true',
      'ids=SW',
      'server=3:off',
    ])
      expect([query, isFilteringCatalog(filterOf(query))]).toEqual([query, true]);
  });
});

describe('sorting', () => {
  const a = makeModel({ id: 1, code: 'ACK**A', refNo: 'FAM-10', gen: 'Gen 10' });
  const b = makeModel({
    id: 2,
    code: 'ACN**F',
    refNo: 'FAM-02',
    gen: 'Gen 4',
    marketStatus: 'new',
  });
  const c = makeModel({ id: 3, code: 'ACU**X', refNo: 'FAM-07', gen: 'Gen 4' });
  const order = (query: string) =>
    sortCatalogModels(
      [c, a, b],
      catalogSortOf(new URLSearchParams(query)),
      CATALOG_MARKET_STATUSES,
    ).map((m) => m.id);

  it('sorts by code without a choice, and by each column with numbers in reading order', () => {
    expect(order('')).toEqual([1, 2, 3]);
    expect(order('sort=nothing')).toEqual([1, 2, 3]);
    expect(order('sort=code&dir=desc')).toEqual([3, 2, 1]);
    expect(order('sort=ref')).toEqual([2, 3, 1]);
    expect(order('sort=gen&dir=desc')).toEqual([1, 2, 3]);
    expect(order('sort=status')).toEqual([2, 1, 3]);
  });
});
