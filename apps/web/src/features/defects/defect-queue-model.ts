/** Pure helpers of the defect queue: the rows of one page grouped by status or by assignee. */
import type { DefectListItem, DefectStatus, UserRef } from '@tmt/shared';

export type QueueGroupBy = 'status' | 'assignee' | 'none';

/** The heading of a group: a status, a person (`null` = unassigned), or none (one list). */
export type QueueHeading =
  { kind: 'status'; status: DefectStatus } | { kind: 'assignee'; user: UserRef | null } | null;

export interface QueueGroup {
  key: string;
  heading: QueueHeading;
  items: DefectListItem[];
}

/** People by name, unassigned last; rows keep the order the server returned them in. */
function byAssignee(items: readonly DefectListItem[]): QueueGroup[] {
  const groups = new Map<string, QueueGroup>();
  for (const d of items) {
    const key = d.assignee ? `user:${d.assignee.id}` : 'user:none';
    const group = groups.get(key) ?? {
      key,
      heading: { kind: 'assignee', user: d.assignee },
      items: [],
    };
    group.items.push(d);
    groups.set(key, group);
  }
  const name = (g: QueueGroup) =>
    g.heading?.kind === 'assignee' ? g.heading.user?.displayName : undefined;
  return [...groups.values()].toSorted((a, b) => {
    const [na, nb] = [name(a), name(b)];
    if (na === undefined || nb === undefined) return na === undefined ? 1 : -1;
    return na.localeCompare(nb);
  });
}

/**
 * Groups the rows of a page by status (in the order the server lists the statuses) or by
 * assignee (people by name, unassigned last); rows keep the order the server returned them in.
 * Empty groups are left out. `none` = one list.
 */
export function groupQueue(
  items: readonly DefectListItem[],
  statusOrder: readonly DefectStatus[],
  by: QueueGroupBy,
): QueueGroup[] {
  if (by === 'none') return items.length ? [{ key: 'all', heading: null, items: [...items] }] : [];
  if (by === 'assignee') return byAssignee(items);
  return statusOrder
    .map((status) => ({
      key: status,
      heading: { kind: 'status' as const, status },
      items: items.filter((d) => d.status === status),
    }))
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
