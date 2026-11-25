import { describe, expect, it } from '@jest/globals';
import { itemPath, linkCandidate, osSuggestions, type DeviceLibrary } from '../src';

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
  ['Platform', 'Android'],
  ['Mobile', 'Phone A', 'Android'],
  ['OS ver', '15', 'Phone A'],
  ['Resolution', '1080 x 2400', 'Phone A'],
  ['Mobile', 'Phone B', 'Android'],
  ['Platform', 'iOS'],
  ['Mobile', 'Phone C', 'iOS'],
  ['OS ver', '15', 'Phone C'],
  ['Type', 'RA'],
  ['Unit model', 'Model A', 'RA'],
  ['FW version', '1.0.0', 'Model A'],
]);
const id = (value: string) => lib.items.find((i) => i.value === value)!.id;

describe('linking lab devices to the library', () => {
  it('shows the path of an item', () => {
    expect(itemPath(lib, id('Phone A'))).toBe('Android › Phone A');
    expect(itemPath(lib, 'nope')).toBeNull();
  });

  it('links only a single model-level item with the same name', () => {
    expect(linkCandidate(lib, ' phone a ')?.id).toBe(id('Phone A'));
    expect(linkCandidate(lib, 'Phone B')).toBeNull();
    expect(linkCandidate(lib, '15')).toBeNull();
    expect(linkCandidate(lib, null)).toBeNull();
    const twice = build([
      ['Mobile', 'Phone A'],
      ['OS ver', '1', 'Phone A'],
      ['Mobile', 'Phone A'],
      ['OS ver', '2', 'Phone A'],
    ]);
    expect(linkCandidate(twice, 'Phone A')).toBeNull();
  });

  it('suggests OS and firmware values below an item', () => {
    expect(osSuggestions(lib, id('Phone A'))).toEqual(['15']);
    expect(osSuggestions(lib, id('Model A'))).toEqual(['1.0.0']);
    expect(osSuggestions(lib, id('Android'))).toEqual(['15']);
  });
});
