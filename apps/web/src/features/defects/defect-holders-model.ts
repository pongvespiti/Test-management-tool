/** Pure helper of the "Who holds them" strip of the Defects page. */
import { NO_ASSIGNEE, type FacetCounts, type UserRef } from '@tmt/shared';

export interface HolderChip {
  /** User id, or `'none'` for the defects with no assignee. */
  value: number | typeof NO_ASSIGNEE;
  /** The person, or null for "Unassigned". */
  user: UserRef | null;
  count: number;
}

/**
 * One chip per person who holds defects of the list (the assignee counts of the facets), most
 * defects first and then by name; "Unassigned" last. Someone no longer in the member list is
 * shown by id.
 */
export function holderChips(
  counts: FacetCounts | undefined,
  people: readonly UserRef[],
): HolderChip[] {
  if (!counts) return [];
  const chips: HolderChip[] = Object.entries(counts)
    .filter(([key, count]) => key !== NO_ASSIGNEE && count > 0)
    .map(([key, count]) => {
      const id = Number(key);
      const user = people.find((p) => p.id === id) ?? { id, username: key, displayName: key };
      return { value: id, user, count };
    })
    .toSorted(
      (a, b) => b.count - a.count || a.user!.displayName.localeCompare(b.user!.displayName),
    );
  const none = counts[NO_ASSIGNEE] ?? 0;
  return none > 0 ? [...chips, { value: NO_ASSIGNEE, user: null, count: none }] : chips;
}
