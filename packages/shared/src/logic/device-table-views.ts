/**
 * The on-screen views of a Device under test table (design §4): groups of columns from the library,
 * cards (B), header groups (C), tree (D), matrix with results (F), summary, filtering, combinations.
 */
import type { DeviceTableView } from '../enums';
import { ancestorsOf, type DeviceLibrary } from './device-library';
import type { DeviceTable } from './device-table';
import { envKey } from './env-dimensions';
import type { TopicJudgement } from './topic-summary';

type Entry = { label: string; value: string };

/** Project colours of the Device under test tables (`#RRGGBB`); formal print ignores them. */
export interface DeviceTableColors {
  /** Column header row (A, and C under the group row) and its text. */
  headerBg: string;
  headerText: string;
  /** Group row of view C and its text; the column header row of C is a darker shade of it. */
  groupBg: string;
  groupText: string;
  /** Cells merged over several rows. */
  mergedFill: string;
  /** Every second row (null = no stripes). */
  stripe: string | null;
}

export const DEFAULT_DEVICE_TABLE_COLORS: DeviceTableColors = {
  headerBg: '#F1F3F5',
  headerText: '#5C6670',
  groupBg: '#2B4A7C',
  groupText: '#FFFFFF',
  mergedFill: '#EAF0F9',
  stripe: null,
};

export interface DeviceTableSettings {
  /** View shown to users who did not choose one. */
  defaultView: DeviceTableView;
  colors: DeviceTableColors;
  /** Rows (A, C), cards per unit (B), leaves (D), matrix rows × columns (F) before "Show all". */
  limits: { A: number; B: number; C: number; D: number; fRows: number; fCols: number };
}

export const DEFAULT_DEVICE_TABLE_SETTINGS: DeviceTableSettings = {
  defaultView: 'A',
  colors: DEFAULT_DEVICE_TABLE_COLORS,
  limits: { A: 5, B: 6, C: 5, D: 8, fRows: 8, fCols: 4 },
};

/**
 * Group of every column: the type of the top-level library item its values hang under (unit side,
 * phone side …); null for typed headers or types without items.
 */
export function columnGroups(table: DeviceTable, lib: DeviceLibrary): (string | null)[] {
  return table.columns.map((c) => {
    if (!c.typeId) return null;
    const item = lib.items.find((i) => i.typeId === c.typeId);
    if (!item) return null;
    const top = ancestorsOf(lib, item.id).at(-1) ?? item;
    return top.typeId;
  });
}

const distinct = (table: DeviceTable, col: number) => [
  ...new Set(table.rows.map((r) => r[col] ?? '').filter(Boolean)),
];

/**
 * Default axes of the matrix: the most varied column of each of the two groups with most values
 * (rows = the larger one); without groups, the two most varied columns. null below two columns.
 */
export function defaultAxes(
  table: DeviceTable,
  lib: DeviceLibrary,
): { rowCol: number; colCol: number } | null {
  if (table.columns.length < 2) return null;
  const groups = columnGroups(table, lib);
  const count = (c: number) => distinct(table, c).length;
  const keyOf = new Map<string, number>();
  groups.forEach((g, c) => {
    if (g === null) return;
    const before = keyOf.get(g);
    if (before === undefined || count(c) > count(before)) keyOf.set(g, c);
  });
  const keys = keyOf.size >= 2 ? [...keyOf.values()] : table.columns.map((_, c) => c);
  const ranked = keys.sort((a, b) => count(b) - count(a) || a - b);
  if (ranked.length < 2) return null;
  return { rowCol: ranked[0]!, colCol: ranked[1]! };
}

/** Run of a row, as the matrix reads it. */
export interface DeviceRun {
  code: string;
  environment: Entry[];
  result: TopicJudgement;
}

const SEVERITY: Record<TopicJudgement, number> = {
  pass: 0,
  not_started: 1,
  in_progress: 2,
  not_pass: 3,
};

/** The worse of two results (NOT PASS > IN PROGRESS > NOT STARTED > PASS). */
export const worseResult = (a: TopicJudgement | null, b: TopicJudgement): TopicJudgement =>
  a === null || SEVERITY[b] > SEVERITY[a] ? b : a;

export interface DeviceMatrix {
  rows: string[];
  cols: string[];
  /** Worst result of the runs having both values; null = no run. */
  cells: (TopicJudgement | null)[][];
}

/** Matrix of two columns' values with the results of the runs whose environment has both. */
export function deviceMatrix(
  table: DeviceTable,
  rowCol: number,
  colCol: number,
  runs: readonly DeviceRun[],
): DeviceMatrix {
  const rows = distinct(table, rowCol);
  const cols = distinct(table, colCol);
  const rowLabel = envKey(table.columns[rowCol]?.label ?? '');
  const colLabel = envKey(table.columns[colCol]?.label ?? '');
  const has = (run: DeviceRun, label: string, value: string) =>
    run.environment.some((e) => envKey(e.label) === label && envKey(e.value) === envKey(value));
  return {
    rows,
    cols,
    cells: rows.map((r) =>
      cols.map((c) =>
        runs
          .filter((run) => has(run, rowLabel, r) && has(run, colLabel, c))
          .reduce<TopicJudgement | null>((acc, run) => worseResult(acc, run.result), null),
      ),
    ),
  };
}

export interface DeviceTreeNode {
  column: string;
  value: string;
  children: DeviceTreeNode[];
}

/**
 * Rows as a tree, one level per column; equal values under the same parent are one node. An empty
 * cell makes no node: what follows it moves up to the level above (a unit without a phone has no
 * blank "Phone" line).
 */
export function deviceTree(table: DeviceTable): DeviceTreeNode[] {
  const build = (rows: string[][], col: number): DeviceTreeNode[] => {
    if (col >= table.columns.length) return [];
    const order: string[] = [];
    const byValue = new Map<string, string[][]>();
    for (const r of rows) {
      const v = (r[col] ?? '').trim() ? (r[col] ?? '') : '';
      if (!byValue.has(v)) {
        byValue.set(v, []);
        order.push(v);
      }
      byValue.get(v)!.push(r);
    }
    return order.flatMap((v) =>
      v === ''
        ? build(byValue.get(v)!, col + 1)
        : [
            {
              column: table.columns[col]!.label,
              value: v,
              children: build(byValue.get(v)!, col + 1),
            },
          ],
    );
  };
  return build(table.rows, 0);
}

/** Leaves of a tree (nodes without children). */
export const treeLeaves = (nodes: readonly DeviceTreeNode[]): number =>
  nodes.reduce((n, node) => n + (node.children.length ? treeLeaves(node.children) : 1), 0);

export interface DeviceCard {
  /** Header of the first column and its value (the unit). */
  label: string;
  value: string;
  /** Every column of the card header (the unit side) with its value, first column first. */
  head: Entry[];
  /** The other columns of each row under it. */
  items: Entry[][];
}

/**
 * One card per set of unit values with the rest of its rows (B). With the library, the unit side is
 * every column grouped like the first one (type, model, SW ID …); without it, the first column.
 */
export function deviceCards(table: DeviceTable, lib?: DeviceLibrary): DeviceCard[] {
  const groups = lib ? columnGroups(table, lib) : [];
  const headCols = table.columns.flatMap((_, i) =>
    i === 0 || (groups[0] !== undefined && groups[0] !== null && groups[i] === groups[0])
      ? [i]
      : [],
  );
  const cards: (DeviceCard & { key: string })[] = [];
  for (const r of table.rows) {
    const key = JSON.stringify(headCols.map((c) => r[c] ?? ''));
    let card = cards.find((c) => c.key === key);
    if (!card) {
      const head = headCols.map((c) => ({ label: table.columns[c]!.label, value: r[c] ?? '' }));
      card = { key, label: head[0]?.label ?? '', value: head[0]?.value ?? '', head, items: [] };
      cards.push(card);
    }
    const rest = table.columns
      .flatMap((c, i) => (headCols.includes(i) ? [] : [{ label: c.label, value: r[i] ?? '' }]))
      .filter((e) => e.value);
    if (rest.length) card.items.push(rest);
  }
  return cards.map(({ key: _key, ...card }) => card);
}

/**
 * The value this cell's item sits under (Android for Phone A) when that parent is not a column of
 * the table itself; '' when there is none.
 */
export function parentHint(
  table: DeviceTable,
  lib: DeviceLibrary,
  col: number,
  value: string,
): string {
  const typeId = table.columns[col]?.typeId;
  if (!typeId || !value) return '';
  const shown = new Set(table.columns.map((c) => c.typeId));
  const item = lib.items.find((i) => i.typeId === typeId && envKey(i.value) === envKey(value));
  const parent = item ? lib.items.find((p) => p.id === item.parentId) : undefined;
  return parent && !shown.has(parent.typeId) ? parent.value : '';
}

/** Runs of columns sharing a group, for the group header row (C). label '' = no group. */
export function headerGroups(
  table: DeviceTable,
  lib: DeviceLibrary,
): { label: string; span: number }[] {
  const groups = columnGroups(table, lib);
  const label = (g: string | null) => {
    const type = g ? lib.types.find((t) => t.id === g) : undefined;
    return type ? type.group || type.label : '';
  };
  const out: { label: string; span: number; group: string | null }[] = [];
  groups.forEach((g) => {
    const last = out.at(-1);
    if (last && last.group === g) last.span += 1;
    else out.push({ label: label(g), span: 1, group: g });
  });
  return out.map(({ label: l, span }) => ({ label: l, span }));
}

/**
 * One-line summary for "Collapse all": per group (its name, else the type's label), how many
 * different value sets it has, and the number of rows (combinations).
 */
export function tableSummary(
  table: DeviceTable,
  lib: DeviceLibrary,
): { groups: { label: string; count: number }[]; rows: number } {
  const groups = columnGroups(table, lib);
  const ids = [...new Set(groups.filter((g): g is string => g !== null))];
  return {
    groups: ids.map((g) => {
      const cols = groups.flatMap((x, i) => (x === g ? [i] : []));
      const sets = new Set(
        table.rows
          .map((r) => cols.map((c) => r[c] ?? ''))
          .filter((values) => values.some(Boolean))
          .map((values) => JSON.stringify(values)),
      );
      const type = lib.types.find((t) => t.id === g);
      return { label: type ? type.group || type.label : '', count: sets.size };
    }),
    rows: table.rows.length,
  };
}

/** Rows containing the search text (any cell) and, when set, the value in the column. */
export function filterTable(
  table: DeviceTable,
  opts: { search?: string; column?: number | null; value?: string | null },
): DeviceTable {
  const q = envKey(opts.search ?? '');
  return {
    columns: table.columns,
    rows: table.rows.filter(
      (r) =>
        (!q || r.some((v) => envKey(v).includes(q))) &&
        (opts.column == null || !opts.value || r[opts.column] === opts.value),
    ),
  };
}

/**
 * Rows from picked library items: picks of the same group (first label = top-level type) are
 * alternatives, picks of different groups are crossed (every combination).
 */
export function combineRows(picks: readonly (readonly Entry[])[]): Entry[][] {
  const groups: Entry[][][] = [];
  const keyOf = (p: readonly Entry[]) => envKey(p[0]?.label ?? '');
  const order: string[] = [];
  for (const p of picks) {
    const k = keyOf(p);
    const at = order.indexOf(k);
    if (at === -1) {
      order.push(k);
      groups.push([[...p]]);
    } else groups[at]!.push([...p]);
  }
  return groups
    .reduce<Entry[][]>(
      (rows, group) => rows.flatMap((row) => group.map((p) => [...row, ...p])),
      [[]],
    )
    .filter((r) => r.length > 0);
}
