/** Pure helpers of the summary tab: the view in the URL, labels, saved-view matching, CSV. */
import {
  RESULT_STATUSES,
  filtersToParams,
  paramsToFilters,
  passRateOf,
  type SavedViewDTO,
  type SummaryDTO,
  type SummaryFilters,
} from '@tmt/shared';
import { translateNow } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import type { SummaryView } from '@/services/reports';

export const NOT_SET_LABEL = '(not set)';

/** The mark for a value the runs do not say, in the language in use. */
export const notSetLabel = () => translateNow(NOT_SET_LABEL);

/** A row or column value as text ('' = the runs do not say). */
export function valueLabel(value: string): string {
  return value === '' ? notSetLabel() : value;
}

/** Label of a dimension key: environment labels as they are, built-ins by name. */
export function dimensionLabel(data: SummaryDTO | undefined, key: string): string {
  const label = data?.dimensions.find((d) => d.key === key)?.label ?? key.replace(/^@/, '');
  return translateNow(label); // a built-in has Thai wording; an environment label passes through
}

function keyList(values: string[]): string[] {
  return values.filter((v, i) => v !== '' && values.indexOf(v) === i);
}

export function readView(params: URLSearchParams): SummaryView {
  return {
    rows: keyList(params.getAll('rows')),
    cols: keyList(params.getAll('cols')),
    filters: paramsToFilters(params.getAll('f')),
  };
}

/** How a matrix cell is shown: pass rate with counts, or the worst result as one badge. */
export type CellDisplay = 'rate' | 'result';

export function readDisplay(params: URLSearchParams): CellDisplay {
  return params.get('show') === 'result' ? 'result' : 'rate';
}

/** Writes the view into the URL params (other params such as `tab` and `release` are kept). */
export function writeView(prev: URLSearchParams, view: SummaryView): URLSearchParams {
  const next = new URLSearchParams(prev);
  next.delete('rows');
  next.delete('cols');
  next.delete('f');
  for (const r of view.rows) next.append('rows', r);
  for (const c of view.cols) next.append('cols', c);
  for (const f of filtersToParams(view.filters)) next.append('f', f);
  return next;
}

/** Filters without the keys that have no value chosen. */
export function cleanFilters(filters: SummaryFilters): SummaryFilters {
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => v.length > 0));
}

export function filterCount(view: SummaryView): number {
  return Object.keys(cleanFilters(view.filters)).length;
}

function sameList(a: readonly string[], b: readonly string[]): boolean {
  const sortedB = b.toSorted();
  return a.length === b.length && a.toSorted().every((v, i) => v === sortedB[i]);
}

/** True when the saved view is exactly what is on screen. */
export function sameView(a: SummaryView, b: SummaryView): boolean {
  if (a.rows.join('\u0000') !== b.rows.join('\u0000')) return false;
  if (a.cols.join('\u0000') !== b.cols.join('\u0000')) return false;
  const fa = cleanFilters(a.filters);
  const fb = cleanFilters(b.filters);
  const keys = Object.keys(fa);
  return (
    keys.length === Object.keys(fb).length && keys.every((k) => fb[k] && sameList(fa[k]!, fb[k]!))
  );
}

export function activeSavedView(
  views: readonly SavedViewDTO[],
  view: SummaryView,
): SavedViewDTO | null {
  return views.find((v) => sameView(v.config, view)) ?? null;
}

/** Pass rate of a cell as text: "75%", or "—" when nothing counts. */
export function rateText(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 100)}%`;
}

function esc(v: string | number): string {
  const t = String(v);
  return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

/** Labels of several dimensions joined: "Unit model × Platform". */
export function dimensionsLabel(data: SummaryDTO | undefined, keys: readonly string[]): string {
  return keys.map((k) => dimensionLabel(data, k)).join(' × ');
}

/** A combination of values as text: "A · Android · 15". */
export function tupleLabel(values: readonly string[]): string {
  return values.map(valueLabel).join(' · ');
}

export const tupleKey = (values: readonly string[]) => values.join('\u0001');

/** Cells by `row key \0 col key`. */
export function cellLookup(data: SummaryDTO): Map<string, SummaryDTO['cells'][number]> {
  return new Map(data.cells.map((c) => [`${tupleKey(c.row)}\u0000${tupleKey(c.col)}`, c]));
}

/**
 * Table as CSV: one column per row dimension, then with no column dimension the runs, pass rate
 * and counts, else a pair of columns (runs, pass rate) per column combination.
 */
export function summaryCsv(data: SummaryDTO): string {
  const rowHeads = data.rows.length
    ? data.rows.map((k) => dimensionLabel(data, k))
    : ['All test runs'];
  const rowCells = (row: string[]) => (data.rows.length ? row.map(valueLabel) : ['All test runs']);
  const lookup = cellLookup(data);
  const lines: string[] = [];
  if (data.cols.length === 0) {
    lines.push(
      [...rowHeads, 'Runs', 'Pass rate', ...RESULT_STATUSES.map((s) => RESULT_LABELS[s])]
        .map(esc)
        .join(','),
    );
    for (const row of data.rowValues) {
      const cell = lookup.get(`${tupleKey(row)}\u0000`);
      if (!cell) continue;
      lines.push(
        [
          ...rowCells(row),
          cell.runs.length,
          rateText(passRateOf(cell.counts)),
          ...RESULT_STATUSES.map((s) => cell.counts[s]),
        ]
          .map(esc)
          .join(','),
      );
    }
    return lines.join('\n') + '\n';
  }
  lines.push(
    [
      ...rowHeads,
      ...data.colValues.flatMap((c) => [`${tupleLabel(c)} runs`, `${tupleLabel(c)} pass rate`]),
    ]
      .map(esc)
      .join(','),
  );
  for (const row of data.rowValues) {
    const cells = data.colValues.map((col) => lookup.get(`${tupleKey(row)}\u0000${tupleKey(col)}`));
    lines.push(
      [
        ...rowCells(row),
        ...cells.flatMap((c) => (c ? [c.runs.length, rateText(passRateOf(c.counts))] : ['', ''])),
      ]
        .map(esc)
        .join(','),
    );
  }
  return lines.join('\n') + '\n';
}
