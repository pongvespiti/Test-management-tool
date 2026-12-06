import type { MyWorkItemDTO } from '@tmt/shared';

/** The order of the groups: what needs attention first. */
export const WAITING_GROUP_ORDER = ['ng', 'blocked', 'untested'] as const;
export type WaitingStatus = (typeof WAITING_GROUP_ORDER)[number];

export interface WaitingGroup {
  status: WaitingStatus;
  items: MyWorkItemDTO[];
}

/** Does the item match the typed text (case id, title, run, plan, build)? */
export function matchesWaiting(item: MyWorkItemDTO, text: string): boolean {
  const q = text.trim().toLowerCase();
  if (!q) return true;
  return [item.displayId, item.title, item.runCode, item.planDocNo, item.build?.name ?? '']
    .join('\n')
    .toLowerCase()
    .includes(q);
}

/** Items that match `text`, in the groups NG, Blocked, Untested (a group without items is left out). */
export function groupWaiting(items: readonly MyWorkItemDTO[], text: string): WaitingGroup[] {
  const hits = items.filter((item) => matchesWaiting(item, text));
  return WAITING_GROUP_ORDER.map((status) => ({
    status,
    items: hits.filter((item) => item.status === status),
  })).filter((group) => group.items.length > 0);
}
