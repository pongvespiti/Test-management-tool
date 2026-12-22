import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_ID_PLACES,
  catalogIdCounts,
  catalogIdState,
  catalogSetValues,
  changedIds,
  isCatalogId,
  latestCalendarDate,
  matchCatalogIds,
  modelMissesIds,
  normalizeCatalogId,
  shiftCalendarDate,
  type CatalogIds,
} from '../src';

const FULL: CatalogIds = {
  swIndoor: 'SW-4120',
  swOutdoor: 'SW-5120',
  eepromIndoor: 'EE-2214',
  eepromOutdoor: 'EE-3310',
};
const EMPTY: CatalogIds = { swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };
const cls = (currentSet: CatalogIds | null, retiredAt: string | null = null) => ({
  currentSet,
  retiredAt,
});
const RETIRED = '2026-12-01T00:00:00.000Z';

describe('writing an ID', () => {
  it('is trimmed, upper case, with one space for any white space', () => {
    expect(normalizeCatalogId('  sw-4120\t\u00a0 rev  b ')).toBe('SW-4120 REV B');
    expect(normalizeCatalogId('   ')).toBe('');
  });

  it.each(['', ' ', 'sw-4120', 'A_1.2/b 3', '7'])('accepts %j', (id) => {
    expect(isCatalogId(id)).toBe(true);
  });

  it.each(['-', '. /', 'SW#1', 'SW,1', 'ßW-1', 'ıd-1', 'ชุด 1'])('refuses %j', (id) => {
    expect(isCatalogId(id)).toBe(false);
  });
});

it('refuses a very long text at once', () => {
  const start = performance.now();
  expect(isCatalogId(`${'A'.repeat(200_000)}#`)).toBe(false);
  expect(performance.now() - start).toBeLessThan(1000);
});

describe('missing IDs', () => {
  it('tells a complete set from one with gaps and from none', () => {
    expect(catalogIdState(FULL)).toBe('complete');
    for (const place of CATALOG_ID_PLACES)
      expect(catalogIdState({ ...FULL, [place]: '' })).toBe('partial');
    expect(catalogIdState(EMPTY)).toBe('none');
    expect(catalogIdState(null)).toBe('none');
  });

  it('counts the classes in use only', () => {
    const model = {
      classes: [cls(FULL), cls({ ...FULL, swOutdoor: '' }), cls(null), cls(null, RETIRED)],
    };
    expect(catalogIdCounts(model)).toEqual({ total: 3, complete: 1, none: 1 });
    expect(modelMissesIds(model)).toBe(true);
    expect(modelMissesIds({ classes: [cls(FULL), cls(null, RETIRED)] })).toBe(false);
  });

  it('a model without a class in use misses none', () => {
    expect(modelMissesIds({ classes: [] })).toBe(false);
    expect(modelMissesIds({ classes: [cls(null, RETIRED)] })).toBe(false);
  });
});

describe('comparing sets', () => {
  it('names the IDs that differ, also when one was missing', () => {
    expect(changedIds(FULL, FULL)).toEqual([]);
    expect(changedIds({ ...FULL, eepromOutdoor: '' }, { ...FULL, swIndoor: 'SW-4121' })).toEqual([
      'swIndoor',
      'eepromOutdoor',
    ]);
  });

  it('gives the history the IDs, the label and the start, not the record id', () => {
    const set = { id: 9, ...FULL, label: 'final' as const };
    expect(catalogSetValues(set, null)).toEqual({ ...FULL, label: 'final', validFrom: null });
  });
});

describe('matchCatalogIds', () => {
  const a = cls(FULL);
  const b = cls({ ...FULL, swIndoor: 'EE-2214' });
  const model = { classes: [a, b, cls(null), cls(FULL, RETIRED)] };

  it.each(CATALOG_ID_PLACES.map((place) => [place]))('finds %s of a current set', (place) => {
    const own = { ...EMPTY, [place]: 'XY-77' };
    expect(matchCatalogIds({ classes: [cls(own)] }, 'y-7')).toEqual([
      { cls: cls(own), places: [place] },
    ]);
  });

  it('names each class in use with every place', () => {
    expect(matchCatalogIds(model, ' ee-2214 ')).toEqual([
      { cls: a, places: ['eepromIndoor'] },
      { cls: b, places: ['swIndoor', 'eepromIndoor'] },
    ]);
  });

  it('matches nothing without a text', () => {
    expect(matchCatalogIds(model, '  ')).toEqual([]);
  });
});

describe('calendar dates', () => {
  it('moves over months, leap days and years', () => {
    expect(shiftCalendarDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(shiftCalendarDate('2028-03-01', -1)).toBe('2028-02-29');
  });

  it('the latest date is that of UTC+14', () => {
    expect(latestCalendarDate(new Date('2026-12-22T09:59:59.999Z'))).toBe('2026-12-22');
    expect(latestCalendarDate(new Date('2026-12-22T10:00:00.000Z'))).toBe('2026-12-23');
  });
});
