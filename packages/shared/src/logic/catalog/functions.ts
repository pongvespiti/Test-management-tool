/** Unit functions: how names are compared, their order, and the search of the spec pages. */
import type { CatalogFunctionRefDTO } from '../../dto';
import type { CatalogFunctionMove } from '../../enums';

/** A group or function name as it is stored: trimmed, one space for any white space. */
export function normalizeCatalogName(raw: string): string {
  return raw.normalize('NFC').trim().replace(/\s+/g, ' ');
}

/**
 * Decides which functions are the same, and how a workbook header is remembered: group and name
 * without case. A tab joins them; a normalised name holds none.
 */
export function catalogFunctionKey(groupName: string, name: string): string {
  return [groupName, name].map((v) => normalizeCatalogName(v).toLowerCase()).join('\t');
}

type Ordered = Pick<
  CatalogFunctionRefDTO,
  'id' | 'groupName' | 'groupOrder' | 'name' | 'sortOrder'
>;

/** The order of every list and table: groups, then the functions inside them. */
export function compareCatalogFunctions(a: Ordered, b: Ordered): number {
  return (
    a.groupOrder - b.groupOrder ||
    a.groupName.localeCompare(b.groupName, 'en') ||
    a.sortOrder - b.sortOrder ||
    a.id - b.id
  );
}

export interface CatalogFunctionGroup<F> {
  groupName: string;
  functions: F[];
}

/** The functions by group, both in order. */
export function groupCatalogFunctions<F extends Ordered>(
  functions: readonly F[],
): CatalogFunctionGroup<F>[] {
  const groups = new Map<string, F[]>();
  for (const f of functions.toSorted(compareCatalogFunctions)) {
    const rows = groups.get(f.groupName);
    if (rows) rows.push(f);
    else groups.set(f.groupName, [f]);
  }
  return [...groups].map(([groupName, rows]) => ({ groupName, functions: rows }));
}

/**
 * Where a new function goes: to the end of its group, a new group to the end. A group that exists
 * in other letter case keeps its spelling. `functions` = all of them, retired ones included.
 */
export function placeCatalogFunction(
  functions: readonly Omit<Ordered, 'id' | 'name'>[],
  groupName: string,
): { groupName: string; groupOrder: number; sortOrder: number } {
  const wanted = normalizeCatalogName(groupName);
  const group = functions.filter((f) => f.groupName.toLowerCase() === wanted.toLowerCase());
  const [first] = group;
  if (!first) {
    const groupOrder = Math.max(0, ...functions.map((f) => f.groupOrder)) + 1;
    return { groupName: wanted, groupOrder, sortOrder: 1 };
  }
  const sortOrder = Math.max(...group.map((f) => f.sortOrder)) + 1;
  return { groupName: first.groupName, groupOrder: first.groupOrder, sortOrder };
}

/**
 * The new `sortOrder`s when a function steps up or down: it changes places with the next one in
 * use of its group (retired ones stay where they are). Empty = it cannot move.
 * `functions` = all of them, retired ones included.
 */
export function moveCatalogFunction(
  functions: readonly (Ordered & { retiredAt: string | Date | null })[],
  id: number,
  move: CatalogFunctionMove,
): { id: number; sortOrder: number }[] {
  const moved = functions.find((f) => f.id === id);
  if (!moved || moved.retiredAt !== null) return [];
  const group = functions
    .filter((f) => f.groupName === moved.groupName)
    .toSorted(compareCatalogFunctions);
  const from = group.indexOf(moved);
  const step = move === 'up' ? -1 : 1;
  let to = from + step;
  while (group[to] && group[to]!.retiredAt !== null) to += step;
  const other = group[to];
  if (!other) return [];
  const order = [...group];
  [order[from], order[to]] = [other, moved];
  // Numbered again, so that equal numbers cannot keep the two where they are.
  return order.flatMap((f, i) => (f.sortOrder === i + 1 ? [] : [{ id: f.id, sortOrder: i + 1 }]));
}

export interface CatalogFunctionFilter {
  /** Part of the English or Thai name. */
  q: string;
  /** Null = every group. */
  groupName: string | null;
}

export function filterCatalogFunctions<
  F extends Pick<CatalogFunctionRefDTO, 'groupName' | 'name' | 'nameTh'>,
>(functions: readonly F[], { q, groupName }: CatalogFunctionFilter): F[] {
  const text = normalizeCatalogName(q).toLowerCase();
  return functions.filter(
    (f) =>
      (groupName === null || f.groupName === groupName) &&
      (f.name.toLowerCase().includes(text) || (f.nameTh?.toLowerCase().includes(text) ?? false)),
  );
}
