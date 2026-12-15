import type { ReleaseDTO, SessionListItemDTO, SessionStatus } from '@tmt/shared';
import type { ColumnSort } from '@/components/common/sortable-head';
import { elapsedMinutes } from './session-format';

/** Groupings of the sessions list (View options). */
export const SESSION_GROUPINGS = [
  { value: 'status', label: 'Status' },
  { value: 'release', label: 'Release' },
  { value: 'none', label: 'None' },
] as const;
export type SessionGrouping = (typeof SESSION_GROUPINGS)[number]['value'];
export const SESSION_GROUPING_VALUES = SESSION_GROUPINGS.map((g) => g.value);

/** The one column that sorts the list. */
export type SessionSort = ColumnSort<'time'>;

export interface SessionGroup {
  /** A status, `release-<id>`, `no-release` or `all`. */
  key: string;
  /** Name of the release (release groups); null for the other groupings. */
  release: string | null;
  sessions: SessionListItemDTO[];
}

/** Sessions whose key, title, tester, release or build contains the text. */
export function searchSessions(
  items: readonly SessionListItemDTO[],
  text: string,
): SessionListItemDTO[] {
  const needle = text.trim().toLowerCase();
  if (!needle) return [...items];
  return items.filter((s) =>
    [s.key, s.title, s.owner?.displayName, s.release?.name, s.build?.name]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(needle),
  );
}

/** By time spent (a session that has not started counts as none); the server's order otherwise. */
export function sortSessions(
  items: readonly SessionListItemDTO[],
  sort: SessionSort | null,
  now: number,
): SessionListItemDTO[] {
  if (!sort) return [...items];
  const sign = sort.dir === 'desc' ? -1 : 1;
  return items.toSorted((a, b) => sign * (elapsedMinutes(a, now) - elapsedMinutes(b, now)));
}

/**
 * Groups in the order of `statusOrder` (as the server lists the statuses) or of the release list
 * (sessions without a release last); empty groups are left out, the order inside a group is kept.
 */
export function groupSessions(
  items: readonly SessionListItemDTO[],
  grouping: SessionGrouping,
  statusOrder: readonly SessionStatus[],
  releases: readonly Pick<ReleaseDTO, 'id'>[],
): SessionGroup[] {
  if (grouping === 'none')
    return items.length ? [{ key: 'all', release: null, sessions: [...items] }] : [];
  if (grouping === 'status') {
    return statusOrder
      .map((status) => ({
        key: status,
        release: null,
        sessions: items.filter((s) => s.status === status),
      }))
      .filter((g) => g.sessions.length > 0);
  }
  const groups = new Map<string, SessionGroup>();
  for (const s of items) {
    const key = s.release ? `release-${s.release.id}` : 'no-release';
    const group = groups.get(key) ?? { key, release: s.release?.name ?? null, sessions: [] };
    group.sessions.push(s);
    groups.set(key, group);
  }
  const rank = (key: string) => {
    if (key === 'no-release') return Number.MAX_SAFE_INTEGER;
    const at = releases.findIndex((r) => `release-${r.id}` === key);
    return at === -1 ? releases.length : at;
  };
  return [...groups.values()].toSorted(
    (a, b) => rank(a.key) - rank(b.key) || (a.release ?? '').localeCompare(b.release ?? ''),
  );
}
