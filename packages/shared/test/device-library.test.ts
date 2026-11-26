import { describe, expect, it } from '@jest/globals';
import {
  deviceLibrarySchema,
  libraryFromDimensions,
  libraryProblems,
  type DeviceLibrary,
  type EnvDimension,
} from '../src';

const lists: EnvDimension[] = [
  {
    label: 'Adapter type',
    parent: null,
    values: [
      { value: 'Gen 2', parent: null },
      { value: 'Gen 3', parent: null },
    ],
  },
  {
    label: 'Adapter FW',
    parent: 'Adapter type',
    values: [
      { value: '3.4.3', parent: 'Gen 2' },
      { value: '1.16.0', parent: 'gen 3' },
      { value: '9.9', parent: null },
      { value: '7.0', parent: 'Gen 9' },
    ],
  },
];

const valueOf = (lib: DeviceLibrary, id: string | null) =>
  id === null ? null : (lib.items.find((i) => i.id === id)?.value ?? '?');

describe('libraryFromDimensions', () => {
  it('turns each list into a type and puts values under the parent value', () => {
    const lib = libraryFromDimensions(lists);
    expect(lib.types.map((t) => t.label)).toEqual(['Adapter type', 'Adapter FW']);
    const parentOf = (v: string) => valueOf(lib, lib.items.find((i) => i.value === v)!.parentId);
    expect(parentOf('3.4.3')).toBe('Gen 2');
    expect(parentOf('1.16.0')).toBe('Gen 3');
    expect(parentOf('9.9')).toBeNull();
    expect(parentOf('7.0')).toBeNull();
    expect(new Set(lib.items.map((i) => i.id)).size).toBe(lib.items.length);
    expect(lib.items.find((i) => i.value === '3.4.3')!.typeId).toBe(lib.types[1]!.id);
  });

  it('is deterministic and empty for no lists', () => {
    expect(libraryFromDimensions(lists)).toEqual(libraryFromDimensions(lists));
    expect(libraryFromDimensions([])).toEqual({ types: [], items: [] });
  });
});

const base = (): DeviceLibrary => ({
  types: [
    { id: 't1', label: 'Platform', color: null },
    { id: 't2', label: 'OS ver', color: '#1C7ED6' },
  ],
  items: [
    { id: 'a', typeId: 't1', value: 'Android', parentId: null, note: '' },
    { id: 'b', typeId: 't1', value: 'iOS', parentId: null, note: '' },
    { id: 'c', typeId: 't2', value: '15', parentId: 'a', note: '' },
    { id: 'd', typeId: 't2', value: '15', parentId: 'b', note: '' },
  ],
});

describe('libraryProblems', () => {
  it('accepts the same value under different parents', () => {
    expect(libraryProblems(base())).toEqual([]);
  });

  it.each([
    [
      'TYPE_DUPLICATE',
      (l: DeviceLibrary) => l.types.push({ id: 't3', label: ' platform ', color: null }),
    ],
    ['TYPE_UNKNOWN', (l: DeviceLibrary) => (l.items[0]!.typeId = 'zz')],
    ['PARENT_UNKNOWN', (l: DeviceLibrary) => (l.items[2]!.parentId = 'zz')],
    ['CYCLE', (l: DeviceLibrary) => ((l.items[0]!.parentId = 'c'), void 0)],
    [
      'ITEM_DUPLICATE',
      (l: DeviceLibrary) =>
        l.items.push({ id: 'e', typeId: 't2', value: ' 15', parentId: 'a', note: '' }),
    ],
    ['VALUE_EMPTY', (l: DeviceLibrary) => (l.items[1]!.value = '  ')],
  ])('reports %s', (code, change) => {
    const lib = base();
    change(lib);
    expect(libraryProblems(lib).map((p) => p.code)).toContain(code);
    const parsed = deviceLibrarySchema.safeParse(lib);
    expect(parsed.success).toBe(false);
    expect(JSON.stringify(parsed.error?.issues)).toContain(code);
  });

  it('parses a valid library', () => {
    // New colour and group fields are filled with their defaults.
    expect(deviceLibrarySchema.parse(base())).toEqual({
      ...base(),
      types: base().types.map((t) => ({ ...t, group: '', headerColor: null })),
      items: base().items.map((i) => ({ ...i, color: null })),
    });
  });

  it('rejects a bad colour', () => {
    const lib = base();
    lib.types[0]!.color = 'red';
    expect(deviceLibrarySchema.safeParse(lib).success).toBe(false);
  });
});

describe('libraryFromDimensions on messy old lists', () => {
  it('merges values that end up as twins, so the result can be saved', () => {
    const messy: EnvDimension[] = [
      {
        label: 'OS ver',
        parent: null,
        values: [
          { value: '15', parent: 'Android' },
          { value: '15', parent: 'iOS' },
          { value: '16', parent: null },
        ],
      },
    ];
    const lib = libraryFromDimensions(messy);
    expect(lib.items.map((i) => i.value)).toEqual(['15', '16']);
    expect(deviceLibrarySchema.safeParse(lib).success).toBe(true);
  });
});
