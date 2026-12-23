import { describe, expect, it } from '@jest/globals';
import { groupByIndoorSw, type CatalogIds } from '../src/index';

const RETIRED = '2026-12-01T00:00:00.000Z';
const set = (swIndoor: string, swOutdoor = '', eepromIndoor = '', eepromOutdoor = '') => ({
  swIndoor,
  swOutdoor,
  eepromIndoor,
  eepromOutdoor,
});
const cls = (size: number, currentSet: CatalogIds | null, retiredAt: string | null = null) => ({
  size,
  currentSet,
  retiredAt,
});
const model = (
  code: string,
  classes: ReturnType<typeof cls>[],
  retiredAt: string | null = null,
) => ({ code, classes, retiredAt });

const name = (unit: { model: { code: string }; cls: { size: number } }) =>
  unit.model.code.replace('**', String(unit.cls.size));
const groupsOf = (models: ReturnType<typeof model>[]) =>
  groupByIndoorSw(models).groups.map((g) => [g.swIndoor, ...g.units.map(name)]);

describe('groupByIndoorSw', () => {
  it('groups by indoor SW number whatever the other IDs are', () => {
    const { groups, withoutNumber } = groupByIndoorSw([
      model('ACU**X', [
        cls(35, set('SW-1', 'SW-5', 'EE-1', 'EE-2')),
        cls(60, null),
        cls(50, set('', 'SW-5')),
      ]),
      model('ACK**D', [cls(35, set('SW-1', 'SW-6', 'EE-3', 'EE-4')), cls(20, null)]),
    ]);
    expect(groups.map((g) => g.units.map(name))).toEqual([['ACK35D', 'ACU35X']]);
    expect(groups[0]!.models.map((m) => m.code)).toEqual(['ACK**D', 'ACU**X']);
    // No set, or a set without the number.
    expect(withoutNumber.map(name)).toEqual(['ACK20D', 'ACU50X', 'ACU60X']);
  });

  it('leaves out retired models and classes', () => {
    const { groups, withoutNumber } = groupByIndoorSw([
      model('ACA**A', [cls(25, set('SW-1'), RETIRED), cls(35, null, RETIRED)]),
      model('ACB**B', [cls(25, set('SW-1')), cls(35, null)], RETIRED),
    ]);
    expect(groups).toEqual([]);
    expect(withoutNumber).toEqual([]);
  });

  it('puts the groups with more units first, then goes by number', () => {
    expect(
      groupsOf([
        model('ACA**A', [cls(18, set('SW-10')), cls(25, set('SW-9')), cls(35, set('SW-20'))]),
        model('ACB**B', [cls(18, set('SW-20'))]),
      ]),
    ).toEqual([
      ['SW-20', 'ACA35A', 'ACB18B'],
      ['SW-9', 'ACA25A'],
      ['SW-10', 'ACA18A'],
    ]);
  });

  it('sorts units by model code and size; the one with the most IDs comes first', () => {
    const models = [
      model('ACB**B', [
        cls(100, set('SW-1')),
        cls(25, set('SW-1')),
        cls(60, set('SW-1', '', 'EE-1')),
      ]),
      model('ACA**A', [cls(35, set('SW-1')), cls(71, set('SW-1', 'SW-5'))]),
    ];
    const [group] = groupByIndoorSw(models).groups;
    // ACA71A and ACB60B both have two IDs.
    expect(name(group!.first)).toBe('ACA71A');
    expect(group!.units[0]).toBe(group!.first);
    expect(group!.units.map(name)).toEqual(['ACA71A', 'ACA35A', 'ACB25B', 'ACB60B', 'ACB100B']);
    // The order of the input does not matter.
    expect(groupsOf(models.toReversed())).toEqual(groupsOf(models));
  });
});
