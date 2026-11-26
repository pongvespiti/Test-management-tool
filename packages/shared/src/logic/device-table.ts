/**
 * Device under test table of a test plan row: ordered columns (header + library type) and rows of
 * cell values. Stored when edited; otherwise generated from the environments of the linked runs.
 */
import { typeOfLabel, type DeviceLibrary } from './device-library';
import { envKey } from './env-dimensions';

export interface DeviceTableColumn {
  label: string;
  /** Library type the column came from (null = typed header). */
  typeId: string | null;
}

export interface DeviceTable {
  columns: DeviceTableColumn[];
  /** Each row has one value per column ('' = empty). */
  rows: string[][];
}

export const MAX_DEVICE_TABLE_COLUMNS = 20;
export const MAX_DEVICE_TABLE_ROWS = 300;

export const EMPTY_DEVICE_TABLE: DeviceTable = { columns: [], rows: [] };

/** A table with no row holding any value. */
export function isEmptyTable(table: DeviceTable | null | undefined): boolean {
  return !table || table.rows.every((r) => r.every((v) => !v.trim()));
}

/**
 * One row per run environment (identical rows once: a re-run repeats its environment). Columns are
 * the labels the runs use, the library's types first in library order, then the others as first seen.
 */
export function deviceTableFromRuns(
  environments: readonly (readonly { label: string; value: string }[])[],
  library: DeviceLibrary,
): DeviceTable {
  const labels = new Map<string, string>();
  for (const env of environments)
    for (const e of env) {
      const key = envKey(e.label);
      if (key && e.value.trim() && !labels.has(key)) labels.set(key, e.label.trim());
    }
  const typeOrder = new Map(library.types.map((t, i) => [t.id, i]));
  const columns = [...labels.values()]
    .map((label, seen) => {
      const type = typeOfLabel(library, label);
      return {
        column: { label: type?.label ?? label, typeId: type?.id ?? null },
        rank: type ? (typeOrder.get(type.id) ?? 0) : library.types.length + seen,
      };
    })
    .sort((a, b) => a.rank - b.rank)
    .map((c) => c.column);
  const keys = columns.map((c) => envKey(c.label));
  const rows: string[][] = [];
  const seenRows = new Set<string>();
  for (const env of environments) {
    const byKey = new Map(env.map((e) => [envKey(e.label), e.value.trim()]));
    const row = keys.map((k) => byKey.get(k) ?? '');
    const id = row.join('\u0000');
    if (row.every((v) => !v) || seenRows.has(id)) continue;
    seenRows.add(id);
    rows.push(row);
  }
  return { columns, rows };
}

/** Typed text of a row (one line per device) as a one-column table. */
export function deviceTableFromText(text: string, header = 'Device'): DeviceTable {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  return { columns: [{ label: header, typeId: null }], rows: lines.map((l) => [l]) };
}

/** Plain text of a table, one line per row (for comparing steps and plain-text exports). */
export function deviceTableText(table: DeviceTable): string {
  return table.rows
    .map((r) =>
      r
        .map((v) => v.trim())
        .filter(Boolean)
        .join(' / '),
    )
    .filter(Boolean)
    .join('\n');
}

/**
 * Row span of every cell, Excel-like: a cell covers the cells below while the value repeats and
 * the cell to its left covers the same rows. 0 = hidden (covered by a cell above).
 */
export function mergeSpans(table: DeviceTable): number[][] {
  const n = table.rows.length;
  const spans = table.rows.map((r) => r.map(() => 1));
  // Rows where a new block starts in the column to the left (column 0: no blocks).
  let starts = new Set<number>([0]);
  for (let c = 0; c < table.columns.length; c += 1) {
    const next = new Set<number>();
    let top = 0;
    for (let r = 0; r < n; r += 1) {
      const value = table.rows[r]![c] ?? '';
      const above = r > 0 ? (table.rows[top]![c] ?? '') : null;
      const sameBlock = r > 0 && !starts.has(r) && value !== '' && value === above;
      if (sameBlock) {
        spans[top]![c]! += 1;
        spans[r]![c] = 0;
      } else {
        top = r;
        next.add(r);
      }
    }
    starts = c === 0 ? next : new Set([...next, ...starts]);
  }
  return spans;
}

/**
 * The table a test plan row shows: the stored one, else the one from the runs, unless the row has
 * typed text (shown as text). null = nothing to show as a table.
 */
export function shownDeviceTable(row: {
  deviceTable: DeviceTable | null;
  device: string;
  generatedDeviceTable: DeviceTable;
}): DeviceTable | null {
  const table = row.deviceTable ?? (row.device.trim() ? null : row.generatedDeviceTable);
  return isEmptyTable(table) ? null : table;
}
