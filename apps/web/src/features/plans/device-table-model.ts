/** Pure edits of a Device under test table (the editor's draft). */
import { envKey, type DeviceTable, type EnvEntryDTO } from '@tmt/shared';

export const setCell = (t: DeviceTable, row: number, col: number, value: string): DeviceTable => ({
  columns: t.columns,
  rows: t.rows.map((r, i) => (i === row ? r.map((v, c) => (c === col ? value : v)) : r)),
});

export const addRow = (t: DeviceTable): DeviceTable => ({
  columns: t.columns,
  rows: [...t.rows, t.columns.map(() => '')],
});

export const removeRow = (t: DeviceTable, row: number): DeviceTable => ({
  columns: t.columns,
  rows: t.rows.filter((_, i) => i !== row),
});

export function addColumn(
  t: DeviceTable,
  label: string,
  typeId: string | null = null,
): DeviceTable {
  // A table without rows gets its first empty row with the first column.
  const rows = t.rows.length === 0 ? [[]] : t.rows;
  return { columns: [...t.columns, { label, typeId }], rows: rows.map((r) => [...r, '']) };
}

export function removeColumn(t: DeviceTable, col: number): DeviceTable {
  const columns = t.columns.filter((_, i) => i !== col);
  return {
    columns,
    rows: columns.length === 0 ? [] : t.rows.map((r) => r.filter((_, i) => i !== col)),
  };
}

export function moveColumn(t: DeviceTable, col: number, by: -1 | 1): DeviceTable {
  const to = col + by;
  if (to < 0 || to >= t.columns.length) return t;
  const swap = <T>(list: T[]) => {
    const next = [...list];
    [next[col], next[to]] = [next[to]!, next[col]!];
    return next;
  };
  return { columns: swap(t.columns), rows: t.rows.map(swap) };
}

/** Moves a column to another position (drag and drop). */
export function moveColumnTo(t: DeviceTable, from: number, to: number): DeviceTable {
  if (from === to || from < 0 || to < 0 || from >= t.columns.length || to >= t.columns.length)
    return t;
  const move = <T>(list: T[]) => {
    const next = [...list];
    next.splice(to, 0, next.splice(from, 1)[0]!);
    return next;
  };
  return { columns: move(t.columns), rows: t.rows.map(move) };
}

export const renameColumn = (
  t: DeviceTable,
  col: number,
  label: string,
  typeId: string | null,
): DeviceTable => ({
  columns: t.columns.map((c, i) => (i === col ? { label, typeId } : c)),
  rows: t.rows,
});

/**
 * A new row from picked library entries: each entry goes to the column of its label (matched
 * case-insensitively); labels without a column get a new one at the end.
 */
export function addEntriesRow(
  t: DeviceTable,
  entries: readonly EnvEntryDTO[],
  typeIdOf: (label: string) => string | null,
): DeviceTable {
  let table = t;
  for (const e of entries) {
    if (!table.columns.some((c) => envKey(c.label) === envKey(e.label)))
      table = {
        columns: [...table.columns, { label: e.label, typeId: typeIdOf(e.label) }],
        rows: table.rows.map((r) => [...r, '']),
      };
  }
  const row = table.columns.map(
    (c) => entries.find((e) => envKey(e.label) === envKey(c.label))?.value ?? '',
  );
  return { columns: table.columns, rows: [...table.rows, row] };
}

/** Trimmed headers and values, rows without any value dropped. */
export function cleanTable(t: DeviceTable): DeviceTable {
  return {
    columns: t.columns.map((c) => ({ ...c, label: c.label.trim() })),
    rows: t.rows.map((r) => r.map((v) => v.trim())).filter((r) => r.some(Boolean)),
  };
}

/** What the person can see of a table; the library link of a header follows its text. */
function typedText(t: DeviceTable): string {
  const { columns, rows } = cleanTable(t);
  return JSON.stringify([columns.map((c) => c.label), rows]);
}

/** The same as typed work: equal headers and values once cleaned. */
export const sameTable = (a: DeviceTable, b: DeviceTable): boolean => typedText(a) === typedText(b);
