import { describe, expect, it } from '@jest/globals';
import {
  expandPick,
  resolvePick,
  mergeEntries,
  renameInLibrary,
  respellEntries,
  suggestValues,
  unlistedValues,
  type DeviceLibrary,
  type LibraryItem,
} from '../src';

/** Builds a library from `[type, value, parentValue?]` rows (parent = last item with that value). */
function build(rows: [string, string, string?][]): DeviceLibrary {
  const lib: DeviceLibrary = { types: [], items: [] };
  for (const [type, value, parent] of rows) {
    let t = lib.types.find((x) => x.label === type);
    if (!t) lib.types.push((t = { id: `t${lib.types.length + 1}`, label: type, color: null }));
    const p = parent ? [...lib.items].reverse().find((i) => i.value === parent) : undefined;
    lib.items.push({
      id: `i${lib.items.length + 1}`,
      typeId: t.id,
      value,
      parentId: p?.id ?? null,
      note: '',
    });
  }
  return lib;
}

const lib = build([
  ['Type', 'RA'],
  ['Unit model', 'ACU-01', 'RA'],
  ['SW ID', '1.2.3', 'ACU-01'],
  ['SW OD', '2.0', 'ACU-01'],
  ['Platform', 'Android'],
  ['Mobile', 'Phone A', 'Android'],
  ['OS ver', '15', 'Phone A'],
  ['OS ver', '16', 'Phone A'],
  ['Mobile', 'Phone B', 'Android'],
  ['OS ver', '15', 'Phone B'],
  ['Resolution', '1080 x 2400', 'Phone B'],
  ['Platform', 'iOS'],
  ['Mobile', 'Phone C', 'iOS'],
  ['OS ver', '26', 'Phone C'],
  ['Adapter type', 'Gen 2'],
  ['Adapter FW', '3.4.3', 'Gen 2'],
  ['Adapter FW', '5.0.0', 'Gen 2'],
  ['Adapter type', 'Gen 3'],
  ['Adapter FW', '1.13.12', 'Gen 3'],
  ['Adapter FW', '1.16.0', 'Gen 3'],
]);
const idOf = (value: string): string => lib.items.find((i) => i.value === value)!.id;
const e = (label: string, value: string) => ({ label, value });

describe('suggestValues', () => {
  it('filters by the values chosen for ancestor types', () => {
    expect(suggestValues(lib, 'Mobile', [e('Platform', 'android')])).toEqual([
      'Phone A',
      'Phone B',
    ]);
    expect(suggestValues(lib, 'mobile', [])).toEqual(['Phone A', 'Phone B', 'Phone C']);
    expect(suggestValues(lib, 'Mobile', [e('Platform', '  ')])).toEqual([
      'Phone A',
      'Phone B',
      'Phone C',
    ]);
  });

  it('uses the nearest chosen ancestor and keeps values distinct', () => {
    expect(suggestValues(lib, 'OS ver', [e('Mobile', 'Phone B')])).toEqual(['15']);
    expect(suggestValues(lib, 'OS ver', [e('Platform', 'Android')])).toEqual(['15', '16']);
    expect(suggestValues(lib, 'Adapter FW', [e('Adapter type', 'Gen 3')])).toEqual([
      '1.13.12',
      '1.16.0',
    ]);
  });

  it('offers nothing for a label without a type', () => {
    expect(suggestValues(lib, 'Router', [])).toEqual([]);
  });
});

describe('respellEntries', () => {
  it('gives labels and values the spelling of the library', () => {
    const out = respellEntries([e('platform', ' ANDROID '), e('mobile', 'phone a')], lib);
    expect(out.entries).toEqual([e('Platform', 'Android'), e('Mobile', 'Phone A')]);
    expect(out.changed).toBe(4);
  });

  it('leaves values and labels it does not know as typed', () => {
    const out = respellEntries([e('Mobile', 'Phone Z'), e('Router', 'r-1')], lib);
    expect(out.entries).toEqual([e('Mobile', 'Phone Z'), e('Router', 'r-1')]);
    expect(out.changed).toBe(0);
  });
});

describe('unlistedValues', () => {
  it('counts values not in the library, case-insensitively, skipping blanks', () => {
    expect(
      unlistedValues(lib, [
        [e('Mobile', 'Phone Z')],
        [e('mobile', 'phone z'), e('Mobile', 'Phone A')],
        [e('Router', 'R-1')],
        [e('OS ver', '')],
      ]),
    ).toEqual([
      { label: 'Mobile', value: 'Phone Z', runs: 2 },
      { label: 'Router', value: 'R-1', runs: 1 },
    ]);
  });
});

describe('renameInLibrary', () => {
  it('renames every item of a type with that value', () => {
    const out = renameInLibrary(lib, { kind: 'value', list: 'os ver', from: '15', to: '15.0' });
    if ('error' in out) throw new Error(out.error);
    expect(out.library.items.filter((i) => i.value === '15.0')).toHaveLength(2);
  });

  it('renames a type', () => {
    const out = renameInLibrary(lib, { kind: 'list', from: 'Mobile', to: 'Phone' });
    if ('error' in out) throw new Error(out.error);
    expect(out.library.types.map((t) => t.label)).toContain('Phone');
  });

  it('reports errors like the lists did', () => {
    expect(
      renameInLibrary(lib, { kind: 'value', list: 'Adapter FW', from: '1.13.12', to: '1.16.0' }),
    ).toEqual({ error: 'NAME_TAKEN' });
    expect(renameInLibrary(lib, { kind: 'list', from: 'Nope', to: 'X' })).toEqual({
      error: 'LIST_NOT_FOUND',
    });
    expect(renameInLibrary(lib, { kind: 'value', list: 'Mobile', from: 'Nope', to: 'X' })).toEqual({
      error: 'VALUE_NOT_FOUND',
    });
    expect(renameInLibrary(lib, { kind: 'list', from: 'Mobile', to: 'Mobile' })).toEqual({
      error: 'SAME_NAME',
    });
    expect(renameInLibrary(lib, { kind: 'list', from: 'Mobile', to: 'platform' })).toEqual({
      error: 'NAME_TAKEN',
    });
  });
});

describe('expandPick', () => {
  const values = (items: LibraryItem[]) => items.map((i) => i.value);

  it('fills ancestors and asks when a child type has several values', () => {
    const out = expandPick(lib, idOf('Phone A'));
    expect(out.entries).toEqual([e('Platform', 'Android'), e('Mobile', 'Phone A')]);
    expect(out.choices.map((c) => [c.type.label, values(c.options)])).toEqual([
      ['OS ver', ['15', '16']],
    ]);
  });

  it('fills single-valued children', () => {
    const b = lib.items.filter((i) => i.value === 'Phone B')[0]!.id;
    expect(expandPick(lib, b)).toEqual({
      entries: [
        e('Platform', 'Android'),
        e('Mobile', 'Phone B'),
        e('OS ver', '15'),
        e('Resolution', '1080 x 2400'),
      ],
      choices: [],
    });
    expect(expandPick(lib, idOf('ACU-01')).entries).toEqual([
      e('Type', 'RA'),
      e('Unit model', 'ACU-01'),
      e('SW ID', '1.2.3'),
      e('SW OD', '2.0'),
    ]);
  });
});

describe('resolvePick', () => {
  const deep = build([
    ['Platform', 'Android'],
    ['Mobile', 'Phone A', 'Android'],
    ['OS ver', '15', 'Phone A'],
    ['OS ver', '16', 'Phone A'],
    ['Build', 'b1', '16'],
    ['Build', 'b2', '16'],
    ['Patch', 'p1', '15'],
  ]);
  const idOfDeep = (v: string) => deep.items.find((i) => i.value === v)!.id;
  const osKey = `${idOfDeep('Phone A')}:${deep.types.find((t) => t.label === 'OS ver')!.id}`;

  it('shows the first open choice only until it is answered', () => {
    const out = resolvePick(deep, idOfDeep('Phone A'));
    expect(out.choices.map((c) => [c.type.label, c.options.map((o) => o.value), c.picked])).toEqual(
      [['OS ver', ['15', '16'], null]],
    );
    expect(out.choices[0]!.key).toBe(osKey);
  });

  it('follows a chosen option down: single children are filled, several become a new choice', () => {
    const fifteen = resolvePick(deep, idOfDeep('Phone A'), { [osKey]: idOfDeep('15') });
    expect(fifteen.entries).toEqual([
      e('Platform', 'Android'),
      e('Mobile', 'Phone A'),
      e('OS ver', '15'),
      e('Patch', 'p1'),
    ]);
    expect(fifteen.choices.map((c) => c.picked?.value)).toEqual(['15']);

    const sixteen = resolvePick(deep, idOfDeep('Phone A'), { [osKey]: idOfDeep('16') });
    expect(sixteen.entries.at(-1)).toEqual(e('OS ver', '16'));
    expect(sixteen.choices.map((c) => [c.type.label, c.ownerId, c.picked?.value ?? null])).toEqual([
      ['OS ver', idOfDeep('Phone A'), '16'],
      ['Build', idOfDeep('16'), null],
    ]);

    const done = resolvePick(deep, idOfDeep('Phone A'), {
      [osKey]: idOfDeep('16'),
      [sixteen.choices[1]!.key]: idOfDeep('b2'),
    });
    expect(done.entries.map((x) => x.value)).toEqual(['Android', 'Phone A', '16', 'b2']);
    expect(done.choices.every((c) => c.picked)).toBe(true);
  });

  it('ignores an answer that is not one of the options', () => {
    const out = resolvePick(deep, idOfDeep('Phone A'), { [osKey]: 'nope' });
    expect(out.choices.map((c) => c.picked)).toEqual([null]);
  });
});

describe('mergeEntries', () => {
  it('replaces same labels in place and appends new ones', () => {
    expect(
      mergeEntries(
        [e('Platform', 'iOS'), e('App', '1')],
        [e('platform', 'Android'), e('Mobile', 'Phone A')],
      ),
    ).toEqual([e('Platform', 'Android'), e('App', '1'), e('Mobile', 'Phone A')]);
  });
});

/**
 * Coverage instrumentation (`pnpm test:cov`, used by CI) slows the code under test several times,
 * so the time limits below are multiplied then. A normal run keeps the strict limits.
 */
const COVERAGE_SLOWDOWN = 5;
const timeFactor = (globalThis as { __coverage__?: unknown }).__coverage__ ? COVERAGE_SLOWDOWN : 1;

/** Median of `rounds` timings in ms: one slow round (garbage collection) does not decide. */
function medianMs(rounds: number, run: () => void): number {
  const times: number[] = [];
  for (let i = 0; i < rounds; i++) {
    const start = performance.now();
    run();
    times.push(performance.now() - start);
  }
  times.sort((a, b) => a - b);
  return times[Math.floor(times.length / 2)] ?? 0;
}

describe('big libraries', () => {
  const big: DeviceLibrary = { types: [], items: [] };
  big.types.push(
    { id: 'p', label: 'Platform', color: null },
    { id: 'm', label: 'Mobile', color: null },
    { id: 'o', label: 'OS ver', color: null },
  );
  for (let a = 0; a < 2; a++) {
    big.items.push({ id: `pl${a}`, typeId: 'p', value: `P${a}`, parentId: null, note: '' });
    for (let b = 0; b < 300; b++) {
      big.items.push({
        id: `m${a}-${b}`,
        typeId: 'm',
        value: `Phone ${a}-${b}`,
        parentId: `pl${a}`,
        note: '',
      });
      for (let c = 0; c < 7; c++)
        big.items.push({
          id: `o${a}-${b}-${c}`,
          typeId: 'o',
          value: `${c + 10}`,
          parentId: `m${a}-${b}`,
          note: '',
        });
    }
  }

  it('suggests quickly from a library of thousands of items', () => {
    const median = medianMs(10, () => suggestValues(big, 'OS ver', [e('Mobile', 'Phone 1-299')]));
    expect(suggestValues(big, 'OS ver', [e('Mobile', 'Phone 1-299')])).toHaveLength(7);
    expect(median).toBeLessThan(50 * timeFactor);
  });

  it('lists unlisted values of thousands of runs quickly', () => {
    const envs = Array.from({ length: 3000 }, (_, i) => [
      e('Mobile', `Phone 0-${i % 300}`),
      e('OS ver', '99'),
    ]);
    const start = performance.now();
    expect(unlistedValues(big, envs)).toEqual([{ label: 'OS ver', value: '99', runs: 3000 }]);
    expect(performance.now() - start).toBeLessThan(150 * timeFactor);
  });
});
