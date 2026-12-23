import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_SPEC_VALUES,
  catalogIdComparisonWord,
  compareIds,
  compareSpecs,
  type CatalogComparePath,
  type CatalogControlPath,
  type CatalogIds,
  type CatalogSpecValue,
} from '../src/index';

const FULL: CatalogIds = {
  swIndoor: 'SW-1',
  swOutdoor: 'SW-5',
  eepromIndoor: 'EE-2',
  eepromOutdoor: 'EE-3',
};
const NO_OUTDOOR = { ...FULL, swOutdoor: '', eepromOutdoor: '' };

const word = (first: CatalogIds | null, other: CatalogIds | null) =>
  catalogIdComparisonWord(first, other, 'swOutdoor');

describe('compareIds', () => {
  it('compares the three IDs below the indoor SW number', () => {
    expect(compareIds(FULL, { ...FULL, eepromIndoor: 'EE-9' })).toEqual({
      swOutdoor: 'same',
      eepromIndoor: 'different',
      eepromOutdoor: 'same',
    });
  });

  it('never calls a missing ID the same, also when both units lack it', () => {
    const gap = { swOutdoor: 'unknown', eepromIndoor: 'same', eepromOutdoor: 'unknown' };
    expect(compareIds(FULL, NO_OUTDOOR)).toEqual(gap);
    expect(compareIds(NO_OUTDOOR, FULL)).toEqual(gap);
    expect(compareIds(NO_OUTDOOR, NO_OUTDOOR)).toEqual(gap);
  });

  it('knows nothing of a unit without a set', () => {
    const nothing = { swOutdoor: 'unknown', eepromIndoor: 'unknown', eepromOutdoor: 'unknown' };
    expect(compareIds(null, FULL)).toEqual(nothing);
    expect(compareIds(FULL, null)).toEqual(nothing);
  });

  it('says whose ID is missing', () => {
    expect(word(FULL, FULL)).toBe('same');
    expect(word(FULL, { ...FULL, swOutdoor: 'SW-6' })).toBe('different');
    expect(word(FULL, NO_OUTDOOR)).toBe('not_recorded');
    expect(word(NO_OUTDOOR, NO_OUTDOOR)).toBe('not_recorded');
    expect(word(NO_OUTDOOR, FULL)).toBe('not_comparable');
    expect(word(FULL, null)).toBe('not_recorded');
  });
});

type Cell = [number, CatalogControlPath, CatalogSpecValue];
const specs = (...cells: Cell[]) =>
  cells.map(([functionId, controlPath, value]) => ({ functionId, controlPath, value }));
const functions = (...ids: number[]) => ids.map((id) => ({ id }));
const state = (path: CatalogComparePath, ...units: ReturnType<typeof specs>[]) =>
  compareSpecs(functions(1), units, path).states.get(1);

describe('compareSpecs', () => {
  it('compares two units per function of one path', () => {
    const a = specs([1, 'app', 'read_write'], [2, 'app', 'read_only'], [3, 'app', 'read_only']);
    const b = specs([1, 'app', 'read_write'], [2, 'app', 'not_supported']);
    const result = compareSpecs(functions(1, 2, 3, 4), [a, b], 'app');
    expect([...result.states]).toEqual([
      [1, 'same'],
      [2, 'different'],
      [3, 'unknown'],
      // No unit has a cell of this one.
      [4, 'unknown'],
    ]);
    expect(result.counts).toEqual({ same: 1, different: 1, unknown: 2 });
    expect(result.total).toBe(4);
  });

  it('reads a stored "unknown" and no cell as the same', () => {
    const known = specs([1, 'app', 'read_write']);
    expect(state('app', known, specs([1, 'app', 'unknown']))).toBe('unknown');
    expect(state('app', known, specs())).toBe('unknown');
    expect(state('app', specs(), specs())).toBe('unknown');
  });

  it('two known values that differ win over a unit that is not known', () => {
    const rw = specs([1, 'app', 'read_write']);
    const ro = specs([1, 'app', 'read_only']);
    expect(state('app', rw, specs(), ro)).toBe('different');
    expect(state('app', rw, specs(), rw)).toBe('unknown');
    expect(state('app', rw, rw, rw)).toBe('same');
  });

  it('takes a function over both paths: different, then unknown, then same', () => {
    const rw = specs([1, 'app', 'read_write'], [1, 'remote', 'read_write']);
    const appDiffers = specs([1, 'app', 'read_only'], [1, 'remote', 'read_write']);
    const appOnly = specs([1, 'app', 'read_write']);
    const differsAndGap = specs([1, 'app', 'read_only']);
    expect(state('both', rw, rw)).toBe('same');
    expect(state('both', rw, appDiffers)).toBe('different');
    expect(state('remote', rw, appDiffers)).toBe('same');
    expect(state('both', rw, appOnly)).toBe('unknown');
    expect(state('both', rw, differsAndGap)).toBe('different');
    // App and Remote of one unit are never compared with each other.
    const mixed = specs([1, 'app', 'read_only'], [1, 'remote', 'read_write']);
    expect(state('both', mixed, mixed)).toBe('same');
  });

  it('counts only functions in use', () => {
    const unit = specs([1, 'app', 'read_write'], [2, 'app', 'read_only'], [9, 'app', 'read_only']);
    const list = [
      { id: 1, retiredAt: null },
      { id: 2, retiredAt: '2026-12-01T00:00:00.000Z' },
    ];
    const result = compareSpecs(list, [unit, specs()], 'app');
    expect([...result.states.keys()]).toEqual([1]);
    expect(result.total).toBe(1);
  });

  it('classes of one model never differ, and knows nothing without a unit', () => {
    const unit = specs([1, 'app', 'read_write']);
    const list = functions(1, 2);
    expect(compareSpecs(list, [unit], 'app')).toEqual(compareSpecs(list, [unit, unit], 'app'));
    expect(compareSpecs(list, [unit], 'app').counts).toEqual({ same: 1, different: 0, unknown: 1 });
    expect(compareSpecs(list, [], 'app').counts).toEqual({ same: 0, different: 0, unknown: 2 });
  });

  it('always adds up to the number of functions', () => {
    const ids = Array.from({ length: 37 }, (_, i) => i + 1);
    const units = [2, 3, 5].map((step) =>
      specs(
        ...ids.flatMap((id): Cell[] => [
          [id, 'app', CATALOG_SPEC_VALUES[(id * step) % 4]!],
          [id, 'remote', CATALOG_SPEC_VALUES[(id + step) % 4]!],
        ]),
      ),
    );
    for (const path of ['app', 'remote', 'both'] as const) {
      const { counts, total } = compareSpecs(functions(...ids), units, path);
      expect(total).toBe(37);
      expect(counts.same + counts.different + counts.unknown).toBe(37);
    }
  });
});
