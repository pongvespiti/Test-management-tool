import type { RequirementListItemDTO, RequirementSource, SortDirection } from '@tmt/shared';
import type { ColumnSort } from '@/components/common/sortable-head';

/** "Group by" choices of the Requirements list (View options). */
export const REQUIREMENT_GROUPINGS = [
  { value: 'document', label: 'Source document' },
  { value: 'source', label: 'Source' },
  { value: 'none', label: 'None' },
] as const;
export type RequirementGrouping = (typeof REQUIREMENT_GROUPINGS)[number]['value'];
export const REQUIREMENT_GROUPING_VALUES = REQUIREMENT_GROUPINGS.map((g) => g.value);

export type RequirementSortKey = 'title' | 'cases' | 'updated';
export const REQUIREMENT_SORT_KEYS: readonly RequirementSortKey[] = ['title', 'cases', 'updated'];
export type RequirementSort = ColumnSort<RequirementSortKey>;

/** The sort in the address (`sort=cases&dir=desc`); `null` = the order the server sends (by key). */
export function requirementSortOf(sort: string | null, dir: string | null): RequirementSort | null {
  const by = REQUIREMENT_SORT_KEYS.find((k) => k === sort);
  if (!by) return null;
  const direction: SortDirection = dir === 'desc' ? 'desc' : 'asc';
  return { by, dir: direction };
}

export interface RequirementFilters {
  text: string;
  sources: readonly RequirementSource[];
  /** Quick pill "No cases yet". */
  noCases: boolean;
  /** Quick pill "Text changed" (the cases still have to be checked). */
  textChanged: boolean;
}

/** Search by key or title, the source filter and the two quick pills (all must hold). */
export function filterRequirements(
  items: readonly RequirementListItemDTO[],
  f: RequirementFilters,
): RequirementListItemDTO[] {
  const needle = f.text.trim().toLowerCase();
  return items.filter(
    (r) =>
      (needle === '' ||
        r.key.toLowerCase().includes(needle) ||
        r.title.toLowerCase().includes(needle)) &&
      (f.sources.length === 0 || f.sources.includes(r.source)) &&
      (!f.noCases || r.caseCount === 0) &&
      (!f.textChanged || r.needsReview),
  );
}

/** How many requirements each source has (for the Source menu). */
export function countBySource(
  items: readonly RequirementListItemDTO[],
): Partial<Record<RequirementSource, number>> {
  const counts: Partial<Record<RequirementSource, number>> = {};
  for (const r of items) counts[r.source] = (counts[r.source] ?? 0) + 1;
  return counts;
}

export function sortRequirements(
  items: readonly RequirementListItemDTO[],
  sort: RequirementSort | null,
): RequirementListItemDTO[] {
  if (!sort) return [...items];
  const sign = sort.dir === 'desc' ? -1 : 1;
  const value = (r: RequirementListItemDTO): string | number =>
    sort.by === 'title' ? r.title.toLowerCase() : sort.by === 'cases' ? r.caseCount : r.updatedAt;
  return items.toSorted((a, b) => {
    const x = value(a);
    const y = value(b);
    return (x < y ? -1 : x > y ? 1 : 0) * sign;
  });
}

export interface RequirementGroup {
  key: string;
  name: string;
  items: RequirementListItemDTO[];
}

/**
 * Groups in the order their first requirement appears. "Source document" uses the document or
 * project the requirement came from, and the source name when it has none.
 */
export function groupRequirements(
  items: readonly RequirementListItemDTO[],
  grouping: RequirementGrouping,
  sourceLabel: (source: RequirementSource) => string,
): RequirementGroup[] {
  if (grouping === 'none') return [{ key: 'all', name: '', items: [...items] }];
  const groups = new Map<string, RequirementGroup>();
  for (const r of items) {
    const name =
      grouping === 'source' ? sourceLabel(r.source) : r.sourceRef?.trim() || sourceLabel(r.source);
    const key = `${grouping}:${name}`;
    const group = groups.get(key) ?? { key, name, items: [] };
    group.items.push(r);
    groups.set(key, group);
  }
  return [...groups.values()];
}
