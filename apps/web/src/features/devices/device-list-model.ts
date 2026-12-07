import type { DeviceDTO, DeviceKind, DeviceStatus } from '@tmt/shared';
import type { ColumnSort } from '@/components/common/sortable-head';

/** Groupings of the Lab devices list (View options). */
export const DEVICE_GROUPINGS = [
  { value: 'kind', label: 'Kind' },
  { value: 'status', label: 'Status' },
  { value: 'none', label: 'None' },
] as const;
export type DeviceGrouping = (typeof DEVICE_GROUPINGS)[number]['value'];
export const DEVICE_GROUPING_VALUES = DEVICE_GROUPINGS.map((g) => g.value);

/** Columns that sort the list. */
export const DEVICE_SORT_COLUMNS = ['name', 'status', 'holder'] as const;
export type DeviceSortColumn = (typeof DEVICE_SORT_COLUMNS)[number];
export type DeviceSort = ColumnSort<DeviceSortColumn>;

/** The filters of the list; an empty list means "every value". */
export interface DeviceFilters {
  text: string;
  kinds: readonly DeviceKind[];
  statuses: readonly DeviceStatus[];
  /** Only the devices this user holds. */
  heldBy: number | null;
}

const haystack = (d: DeviceDTO) =>
  [d.name, d.model, d.modelPath, d.serial, d.holder?.displayName, d.note]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();

/** Devices that pass the filters (`omit` leaves one filter out, for the counts of its own menu). */
export function filterDevices(
  items: readonly DeviceDTO[],
  filters: DeviceFilters,
  omit?: 'kind' | 'status',
): DeviceDTO[] {
  const needle = filters.text.trim().toLowerCase();
  return items.filter(
    (d) =>
      (!needle || haystack(d).includes(needle)) &&
      (omit === 'kind' || filters.kinds.length === 0 || filters.kinds.includes(d.kind)) &&
      (omit === 'status' || filters.statuses.length === 0 || filters.statuses.includes(d.status)) &&
      (filters.heldBy === null || d.holder?.id === filters.heldBy),
  );
}

/** Rows per kind and per status for the filter menus (each ignores its own filter). */
export function deviceFacets(
  items: readonly DeviceDTO[],
  filters: DeviceFilters,
  userId: number | null,
) {
  const count = <K extends string>(rows: readonly DeviceDTO[], key: (d: DeviceDTO) => K) => {
    const out: Record<string, number> = {};
    for (const d of rows) out[key(d)] = (out[key(d)] ?? 0) + 1;
    return out;
  };
  return {
    kinds: count(filterDevices(items, filters, 'kind'), (d) => d.kind),
    statuses: count(filterDevices(items, filters, 'status'), (d) => d.status),
    /** Devices the signed-in user holds (the "Holder" menu), with the other filters applied. */
    mine: filterDevices(items, { ...filters, heldBy: null }).filter(
      (d) => d.holder !== null && d.holder.id === userId,
    ).length,
  };
}

/** The quick views of the list; the one whose filters are exactly the ones in use is active. */
export type DeviceQuickView = 'available' | 'mine';

export function activeQuickView(filters: DeviceFilters): DeviceQuickView | null {
  const { kinds, statuses, heldBy } = filters;
  if (kinds.length > 0) return null;
  if (heldBy !== null && statuses.length === 0) return 'mine';
  if (heldBy === null && statuses.length === 1 && statuses[0] === 'available') return 'available';
  return null;
}

/** The filters after a quick view is picked (picking the active one again clears it). */
export function withQuickView(
  filters: DeviceFilters,
  view: DeviceQuickView,
  userId: number | null,
): DeviceFilters {
  const base = { ...filters, kinds: [], statuses: [], heldBy: null };
  if (activeQuickView(filters) === view) return base;
  return view === 'available' ? { ...base, statuses: ['available'] } : { ...base, heldBy: userId };
}

const byText = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true });

/**
 * Devices in the order of the sort; `statusOrder` is the order of the statuses the server lists.
 * Without a sort: by name. A device nobody holds goes after the holders, in either direction.
 */
export function sortDevices(
  items: readonly DeviceDTO[],
  sort: DeviceSort | null,
  statusOrder: readonly DeviceStatus[],
): DeviceDTO[] {
  const sign = sort?.dir === 'desc' ? -1 : 1;
  const holder = (d: DeviceDTO) => d.holder?.displayName ?? null;
  const compare = (a: DeviceDTO, b: DeviceDTO): number => {
    if (sort?.by === 'status')
      return sign * (statusOrder.indexOf(a.status) - statusOrder.indexOf(b.status));
    if (sort?.by === 'holder') {
      const [x, y] = [holder(a), holder(b)];
      if (x === null || y === null) return x === y ? 0 : x === null ? 1 : -1;
      return sign * byText(x, y);
    }
    return sign * byText(a.name, b.name);
  };
  return items.toSorted((a, b) => compare(a, b) || byText(a.name, b.name));
}

export interface DeviceGroup {
  /** Kind or status value, or `all`. */
  key: string;
  devices: DeviceDTO[];
}

/** Groups in the order of `order` (kinds or statuses as the server lists them); empty ones are left out. */
export function groupDevices(
  items: readonly DeviceDTO[],
  grouping: DeviceGrouping,
  order: { kinds: readonly DeviceKind[]; statuses: readonly DeviceStatus[] },
): DeviceGroup[] {
  if (grouping === 'none') return items.length ? [{ key: 'all', devices: [...items] }] : [];
  const keys: readonly string[] = grouping === 'kind' ? order.kinds : order.statuses;
  return keys
    .map((key) => ({
      key,
      devices: items.filter((d) => (grouping === 'kind' ? d.kind : d.status) === key),
    }))
    .filter((g) => g.devices.length > 0);
}

/** How many devices are in use and in repair, for the text beside the page title. */
export function deviceTotals(items: readonly DeviceDTO[]): { inUse: number; repair: number } {
  return {
    inUse: items.filter((d) => d.status === 'in_use').length,
    repair: items.filter((d) => d.status === 'repair').length,
  };
}
