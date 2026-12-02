/** Pure helpers of the defect queue: the rows of one page grouped by status. */
import type { DefectListItem, DefectStatus } from '@tmt/shared';

export type QueueGroupBy = 'status' | 'none';

export interface QueueGroup {
  /** Status of the group, or null for the single ungrouped list. */
  status: DefectStatus | null;
  items: DefectListItem[];
}

/**
 * Groups the rows of a page by status, in the order the server lists the statuses; rows keep
 * the order the server returned them in. Empty groups are left out. `none` = one list.
 */
export function groupQueue(
  items: readonly DefectListItem[],
  statusOrder: readonly DefectStatus[],
  by: QueueGroupBy,
): QueueGroup[] {
  if (by === 'none') return items.length ? [{ status: null, items: [...items] }] : [];
  return statusOrder
    .map((status) => ({ status, items: items.filter((d) => d.status === status) }))
    .filter((g) => g.items.length > 0);
}

/** The row shown in the inspector: the picked one if it is still on the page, else the first. */
export function selectedRow(
  groups: readonly QueueGroup[],
  pickedId: number | null,
): DefectListItem | null {
  const rows = groups.flatMap((g) => g.items);
  return rows.find((d) => d.id === pickedId) ?? rows[0] ?? null;
}
