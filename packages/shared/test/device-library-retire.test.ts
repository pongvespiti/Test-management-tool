import { describe, expect, it } from '@jest/globals';
import {
  activeChildrenOf,
  deviceLibrarySchema,
  isInactive,
  linkCandidate,
  osSuggestions,
  resolvePick,
  respellEntries,
  suggestItems,
  suggestValues,
  unlistedValues,
  type DeviceLibrary,
} from '../src';

const lib = (retired: string[] = []): DeviceLibrary => ({
  types: [
    { id: 't-plat', label: 'Platform', color: null },
    { id: 't-phone', label: 'Mobile phone', color: null },
    { id: 't-os', label: 'OS ver', color: null },
  ],
  items: [
    { id: 'plat', typeId: 't-plat', value: 'Android', parentId: null, note: '' },
    { id: 'phoneA', typeId: 't-phone', value: 'Phone A', parentId: 'plat', note: '' },
    { id: 'os14', typeId: 't-os', value: '14', parentId: 'phoneA', note: '' },
    { id: 'os15', typeId: 't-os', value: '15', parentId: 'phoneA', note: '' },
    { id: 'phoneB', typeId: 't-phone', value: 'Phone B', parentId: 'plat', note: '' },
  ].map((i) => (retired.includes(i.id) ? { ...i, retired: true } : i)),
});

describe('retired library items', () => {
  it('are inactive together with everything under them', () => {
    const l = lib(['phoneA']);
    expect(['phoneA', 'os14', 'os15'].map((id) => isInactive(l, id))).toEqual([true, true, true]);
    expect(['plat', 'phoneB'].map((id) => isInactive(l, id))).toEqual([false, false]);
    expect(activeChildrenOf(l, 'plat').map((i) => i.value)).toEqual(['Phone B']);
  });

  it('are no longer suggested', () => {
    expect(suggestValues(lib(['os14']), 'OS ver', [])).toEqual(['15']);
    expect(suggestValues(lib(['phoneA']), 'Mobile phone', []).sort()).toEqual(['Phone B']);
    expect(suggestItems(lib(['os14']), 'Mobile phone', []).map((s) => s.detail)).toEqual([
      'OS ver 15',
      '',
    ]);
  });

  it('are not filled or offered when picking an item above them', () => {
    const { entries, choices } = resolvePick(lib(['os14']), 'phoneA');
    expect(choices).toEqual([]);
    expect(entries.map((e) => e.value)).toEqual(['Android', 'Phone A', '15']);
    expect(resolvePick(lib(['os14', 'os15']), 'phoneA').entries.map((e) => e.value)).toEqual([
      'Android',
      'Phone A',
    ]);
  });

  it('are not offered as OS values or as the model of a lab device', () => {
    expect(osSuggestions(lib(['os14']), 'phoneA')).toEqual(['15']);
    expect(linkCandidate(lib(), 'Phone A')?.id).toBe('phoneA');
    expect(linkCandidate(lib(['phoneA']), 'Phone A')).toBeNull();
  });

  it('stay valid for runs that already use them', () => {
    const l = lib(['os14']);
    const env = [[{ label: 'OS ver', value: '14' }]];
    expect(unlistedValues(l, env)).toEqual([]);
    expect(respellEntries([{ label: 'os ver', value: ' 14 ' }], l)).toEqual({
      entries: [{ label: 'OS ver', value: '14' }],
      changed: 2,
    });
  });

  it('are kept when the library is saved', () => {
    const parsed = deviceLibrarySchema.parse(lib(['os14']));
    expect(parsed.items.find((i) => i.id === 'os14')?.retired).toBe(true);
    expect(parsed.items.find((i) => i.id === 'os15')?.retired).toBeUndefined();
  });
});
