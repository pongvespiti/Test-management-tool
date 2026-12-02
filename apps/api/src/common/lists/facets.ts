/**
 * Value counts of list filter menus ("Topic: System test 3"): pure helpers shared by the list
 * modules. Each menu counts the rows that match every OTHER filter, so ticking values in one menu
 * never hides the other values of that menu.
 */
import type { FacetCounts } from '@tmt/shared';

/** The filters without the given keys (the ones a menu leaves out when it counts). */
export function withoutFilters<Q extends object>(q: Q, keys: readonly (keyof Q)[]): Q {
  const copy = { ...q };
  for (const key of keys) delete copy[key];
  return copy;
}

/** Counts rows by the keys each row gives (a row may give several keys, each counted once). */
export function countBy<T>(
  rows: readonly T[],
  keysOf: (row: T) => readonly (string | null)[],
): FacetCounts {
  const counts: FacetCounts = {};
  for (const row of rows) {
    for (const key of new Set(keysOf(row))) {
      if (key === null) continue;
      counts[key] = (counts[key] ?? 0) + 1;
    }
  }
  return counts;
}
