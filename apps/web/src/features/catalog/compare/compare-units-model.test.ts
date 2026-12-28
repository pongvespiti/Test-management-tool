import { describe, expect, it } from '@jest/globals';
import { groupByIndoorSw } from '@tmt/shared';
import { compareMatrix } from './compare-units-fixtures';
import {
  compareRows,
  compareViewCounts,
  countUnitsBy,
  countWithoutIds,
  matchesUnit,
  shownGroups,
  type CompareFilter,
  type UntestedCheck,
} from './compare-units-model';

const { groups, withoutNumber } = groupByIndoorSw(compareMatrix.models);
const filterOf = (patch: Partial<CompareFilter> = {}): CompareFilter => ({
  q: '',
  view: 'all',
  models: [],
  markets: [],
  ids: '',
  ...patch,
});
const codes = (patch: Partial<CompareFilter> = {}) =>
  shownGroups(groups, filterOf(patch), () => false).map(({ group, units }) => [
    group.swIndoor,
    units.map((u) => u.cls.code),
  ]);

describe('units of Compare', () => {
  it('finds one class by its code, a model by its code and units by an SW number', () => {
    expect(codes({ q: 'acu25x' })).toEqual([['SW-4121', ['ACU25X']]]);
    expect(codes({ q: 'ACK**D' })).toEqual([['SW-4121', ['ACK35D', 'ACK25D']]]);
    expect(codes({ q: 'ackd' })).toEqual([['SW-4121', ['ACK35D', 'ACK25D']]]);
    expect(codes({ q: ' sw-42 ' })).toEqual([['SW-4200', ['ACU50X', 'ACU71X']]]);
    expect(codes({ q: 'SW-5120' })).toEqual([['SW-4121', ['ACK35D', 'ACU25X']]]);
    // An EEPROM ID is for the filter SW/EEPROM.
    expect(codes({ q: 'EE-2261' })).toEqual([]);
  });

  it('filters by model, market and any of the four IDs, of the unit and not of its model', () => {
    expect(codes({ models: [8] })).toEqual([['SW-4121', ['ACK35D', 'ACK25D']]]);
    expect(codes({ markets: ['TW'], view: 'shared' })).toEqual([
      ['SW-4121', ['ACU25X']],
      ['SW-4200', ['ACU50X', 'ACU71X']],
    ]);
    expect(codes({ ids: 'ee-2261' })).toEqual([
      ['SW-4121', ['ACU25X']],
      ['SW-4200', ['ACU50X']],
    ]);
  });

  it('counts the quick views by the whole group, also when one unit of it is shown', () => {
    expect(compareViewCounts(groups, filterOf(), null)).toEqual({
      all: 6,
      shared: 5,
      untested: undefined,
    });
    expect(compareViewCounts(groups, filterOf({ q: 'ACU25X' }), () => true)).toEqual({
      all: 1,
      shared: 1,
      untested: 1,
    });
    expect(
      compareViewCounts(groups, filterOf({ q: 'ACU80X', view: 'shared' }), () => false),
    ).toEqual({
      all: 1,
      shared: 0,
      untested: 0,
    });
  });

  it('shows only the units without a test, and none while that is not known', () => {
    const shown = (isUntested: UntestedCheck) =>
      shownGroups(groups, filterOf({ view: 'untested' }), isUntested).map(({ units }) =>
        units.map((u) => u.cls.code),
      );
    expect(shown((u) => ['ACU25X', 'ACU80X'].includes(u.cls.code))).toEqual([
      ['ACU25X'],
      ['ACU80X'],
    ]);
    expect(shown(null)).toEqual([]);
  });

  it('counts units by model and by market', () => {
    const shown = shownGroups(groups, filterOf(), null);
    expect([...countUnitsBy(shown, (u) => [u.model.id])]).toEqual([
      [8, 2],
      [7, 4],
    ]);
    expect(countUnitsBy(shown, (u) => u.model.markets).get('TH')).toBe(6);
  });

  it('keeps a hidden first unit as the one the others are compared with', () => {
    const rows = (patch: Partial<CompareFilter>) =>
      compareRows(shownGroups(groups, filterOf(patch), () => false)).map((row) =>
        row.kind === 'group' ? row.key : [row.unit.cls.code, row.first.cls.code, row.role],
      );
    expect(rows({ q: 'SW-4200' })).toEqual([
      'group:SW-4200',
      ['ACU50X', 'ACU50X', 'first'],
      ['ACU71X', 'ACU50X', 'other'],
    ]);
    expect(rows({ q: 'ACU25X' })).toEqual([
      'group:SW-4121',
      ['ACK35D', 'ACK35D', 'compared_with'],
      ['ACU25X', 'ACK35D', 'other'],
    ]);
  });

  it('filters the units without an indoor SW number, and counts those an ID cannot find', () => {
    const found = (patch: Partial<CompareFilter>) =>
      withoutNumber.filter((u) => matchesUnit(u, filterOf(patch))).map((u) => u.cls.code);
    expect(found({})).toEqual(['ACK60D', 'ACU60X']);
    expect(found({ q: 'ACU60X' })).toEqual(['ACU60X']);
    expect(found({ ids: '5999' })).toEqual(['ACK60D']);
    expect(countWithoutIds(withoutNumber, filterOf())).toBe(0);
    expect(countWithoutIds(withoutNumber, filterOf({ ids: 'SW' }))).toBe(1);
    expect(countWithoutIds(withoutNumber, filterOf({ ids: 'SW', models: [8] }))).toBe(0);
  });
});
