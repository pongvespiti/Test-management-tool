import { describe, expect, it } from '@jest/globals';
import type { DeviceDTO } from '@tmt/shared';
import {
  activeQuickView,
  deviceFacets,
  deviceTotals,
  filterDevices,
  groupDevices,
  sortDevices,
  withQuickView,
  type DeviceFilters,
} from './device-list-model';

const device = (id: number, over: Partial<DeviceDTO> = {}): DeviceDTO => ({
  id,
  kind: 'unit',
  name: `Unit ${id}`,
  model: null,
  libraryItemId: null,
  modelPath: null,
  serial: null,
  osVersion: null,
  status: 'available',
  holder: null,
  heldSince: null,
  note: null,
  createdAt: '2026-11-01T00:00:00Z',
  updatedAt: '2026-11-01T00:00:00Z',
  ...over,
});
const holder = (id: number, displayName: string) => ({
  status: 'in_use' as const,
  holder: { id, username: displayName.toLowerCase(), displayName },
});

const none: DeviceFilters = { text: '', kinds: [], statuses: [], heldBy: null };
const KINDS = ['unit', 'phone', 'router', 'other'] as const;
const STATUSES = ['available', 'in_use', 'repair'] as const;
const items = [
  device(1, { serial: 'SN-77' }),
  device(2, { kind: 'phone', name: 'Phone K9', ...holder(9, 'Somchai') }),
  device(3, { kind: 'router', name: 'Router R1', status: 'repair' }),
  device(10, { ...holder(5, 'Anan') }),
];

describe('filterDevices', () => {
  it('searches name, serial and holder', () => {
    expect(filterDevices(items, { ...none, text: 'sn-77' }).map((d) => d.id)).toEqual([1]);
    expect(filterDevices(items, { ...none, text: 'somchai' }).map((d) => d.id)).toEqual([2]);
    expect(filterDevices(items, { ...none, text: 'router' }).map((d) => d.id)).toEqual([3]);
  });

  it('keeps devices of any picked kind and status, and of one holder', () => {
    expect(filterDevices(items, { ...none, kinds: ['phone', 'router'] })).toHaveLength(2);
    expect(filterDevices(items, { ...none, statuses: ['in_use'] })).toHaveLength(2);
    expect(filterDevices(items, { ...none, heldBy: 5 }).map((d) => d.id)).toEqual([10]);
  });
});

describe('deviceFacets', () => {
  it('counts each menu with its own filter left out', () => {
    const facets = deviceFacets(items, { ...none, kinds: ['unit'], statuses: ['in_use'] }, 5);
    expect(facets.kinds).toEqual({ unit: 1, phone: 1 });
    expect(facets.statuses).toEqual({ available: 1, in_use: 1 });
    expect(facets.mine).toBe(1);
  });
});

describe('quick views', () => {
  it('knows which view the filters are', () => {
    expect(activeQuickView(none)).toBeNull();
    expect(activeQuickView({ ...none, statuses: ['available'] })).toBe('available');
    expect(activeQuickView({ ...none, heldBy: 5 })).toBe('mine');
    expect(activeQuickView({ ...none, statuses: ['available'], kinds: ['unit'] })).toBeNull();
    expect(activeQuickView({ ...none, statuses: ['available', 'repair'] })).toBeNull();
  });

  it('sets a view, replacing the other filters, and clears it when picked again', () => {
    const picked = withQuickView({ ...none, kinds: ['phone'] }, 'available', 5);
    expect(picked).toEqual({ ...none, statuses: ['available'] });
    expect(withQuickView(picked, 'available', 5)).toEqual(none);
    expect(withQuickView(picked, 'mine', 5)).toEqual({ ...none, heldBy: 5 });
  });
});

describe('sortDevices', () => {
  it('sorts by name with numbers in order, and by name when nothing is picked', () => {
    expect(sortDevices(items, null, STATUSES).map((d) => d.id)).toEqual([2, 3, 1, 10]);
    expect(sortDevices(items, { by: 'name', dir: 'desc' }, STATUSES).map((d) => d.id)).toEqual([
      10, 1, 3, 2,
    ]);
  });

  it('sorts by status in the order the server lists them', () => {
    expect(sortDevices(items, { by: 'status', dir: 'asc' }, STATUSES).map((d) => d.status)).toEqual(
      ['available', 'in_use', 'in_use', 'repair'],
    );
  });

  it('puts devices nobody holds after the holders in either direction', () => {
    const asc = sortDevices(items, { by: 'holder', dir: 'asc' }, STATUSES).map((d) => d.id);
    const desc = sortDevices(items, { by: 'holder', dir: 'desc' }, STATUSES).map((d) => d.id);
    expect(asc).toEqual([10, 2, 3, 1]);
    expect(desc).toEqual([2, 10, 3, 1]);
  });
});

describe('groupDevices', () => {
  const order = { kinds: KINDS, statuses: STATUSES };

  it('groups in the order the server lists and leaves empty groups out', () => {
    expect(groupDevices(items, 'kind', order).map((g) => [g.key, g.devices.length])).toEqual([
      ['unit', 2],
      ['phone', 1],
      ['router', 1],
    ]);
    expect(groupDevices(items, 'status', order).map((g) => g.key)).toEqual([
      'available',
      'in_use',
      'repair',
    ]);
  });

  it('makes one group without headers, and none for an empty list', () => {
    expect(groupDevices(items, 'none', order)).toHaveLength(1);
    expect(groupDevices([], 'none', order)).toEqual([]);
  });
});

describe('deviceTotals', () => {
  it('counts devices in use and in repair', () => {
    expect(deviceTotals(items)).toEqual({ inUse: 2, repair: 1 });
  });
});
