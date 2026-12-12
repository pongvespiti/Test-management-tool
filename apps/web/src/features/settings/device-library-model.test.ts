import { describe, expect, it } from '@jest/globals';
import type { DeviceLibrary } from '@tmt/shared';
import {
  addItem,
  moveItem,
  moveUnder,
  removeItem,
  renameType,
  setItemRetired,
  setTypeColor,
  suggestTypes,
} from './device-library-model';

const lib = (): DeviceLibrary => ({
  types: [
    { id: 't1', label: 'Adapter type', color: null },
    { id: 't2', label: 'Adapter FW', color: null },
    { id: 't3', label: 'Platform', color: null },
  ],
  items: [
    { id: 'g2', typeId: 't1', value: 'Gen 2', parentId: null, note: '' },
    { id: 'f1', typeId: 't2', value: '3.4.3', parentId: 'g2', note: '' },
    { id: 'g3', typeId: 't1', value: 'Gen 3', parentId: null, note: '' },
    { id: 'an', typeId: 't3', value: 'Android', parentId: null, note: '' },
  ],
});

describe('device library model', () => {
  it('adds an item with an existing type (case-insensitive) or a new type', () => {
    const a = addItem(lib(), { parentId: 'g3', typeLabel: 'adapter fw', value: ' 1.16.0 ' });
    const added = a.items.at(-1)!;
    expect(added).toMatchObject({ typeId: 't2', value: '1.16.0', parentId: 'g3', note: '' });
    expect(a.types).toHaveLength(3);
    const b = addItem(lib(), { parentId: null, typeLabel: ' Router ', value: 'R-1' });
    expect(b.types.at(-1)).toMatchObject({ label: 'Router', color: null });
    expect(b.items.at(-1)!.typeId).toBe(b.types.at(-1)!.id);
  });

  it('keeps the revision the library was loaded with', () => {
    const l = { ...lib(), revision: 7 };
    expect(addItem(l, { parentId: null, typeLabel: 'Platform', value: 'iOS' }).revision).toBe(7);
    expect(moveItem(l, 'g3', 'up').revision).toBe(7);
    expect(moveUnder(l, 'f1', null)!.revision).toBe(7);
    expect(removeItem(l, 'f1')!.revision).toBe(7);
  });

  it('refuses to remove an item that has children', () => {
    expect(removeItem(lib(), 'g2')).toBeNull();
    expect(removeItem(lib(), 'f1')!.items.map((i) => i.id)).toEqual(['g2', 'g3', 'an']);
  });

  it('removes types nobody uses any more when an item is removed', () => {
    const out = removeItem(lib(), 'an')!;
    expect(out.types.map((t) => t.label)).toEqual(['Adapter type', 'Adapter FW']);
  });

  it('moves an item among its siblings', () => {
    const top = (l: DeviceLibrary) => l.items.filter((i) => i.parentId === null).map((i) => i.id);
    expect(top(moveItem(lib(), 'g3', 'up'))).toEqual(['g3', 'g2', 'an']);
    expect(top(moveItem(lib(), 'g2', 'up'))).toEqual(['g2', 'g3', 'an']);
    expect(top(moveItem(lib(), 'g2', 'down'))).toEqual(['g3', 'g2', 'an']);
    expect(moveItem(lib(), 'g2', 'down').items.find((i) => i.id === 'f1')!.parentId).toBe('g2');
  });

  it('moves an item under another one, never under itself or its descendants', () => {
    expect(moveUnder(lib(), 'f1', 'g3')!.items.find((i) => i.id === 'f1')!.parentId).toBe('g3');
    expect(moveUnder(lib(), 'f1', null)!.items.find((i) => i.id === 'f1')!.parentId).toBeNull();
    expect(moveUnder(lib(), 'g2', 'f1')).toBeNull();
    expect(moveUnder(lib(), 'g2', 'g2')).toBeNull();
  });

  it('renames a type and sets its colour', () => {
    expect(renameType(lib(), 't3', 'OS').types[2]!.label).toBe('OS');
    expect(setTypeColor(lib(), 't1', '#1C7ED6').types[0]!.color).toBe('#1C7ED6');
    expect(setTypeColor(lib(), 't1', null).types[0]!.color).toBeNull();
  });

  it('suggests the types used by siblings first, then all others', () => {
    expect(suggestTypes(lib(), 'g3')).toEqual(['Adapter FW', 'Adapter type', 'Platform']);
    expect(suggestTypes(lib(), null)).toEqual(['Adapter type', 'Platform', 'Adapter FW']);
  });

  it('retires an item and brings it back without leaving a flag', () => {
    const retired = setItemRetired(lib(), 'g2', true);
    expect(retired.items.find((i) => i.id === 'g2')?.retired).toBe(true);
    expect(retired.items.find((i) => i.id === 'f1')?.retired).toBeUndefined();
    const back = setItemRetired(retired, 'g2', false);
    expect(back.items.find((i) => i.id === 'g2')).toEqual(lib().items[0]);
  });
});
