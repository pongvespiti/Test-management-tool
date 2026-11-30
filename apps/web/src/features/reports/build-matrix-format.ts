import {
  COMPARE_CHANGES,
  type BuildMatrixDTO,
  type BuildMatrixRowDTO,
  type CompareChange,
} from '@tmt/shared';
import { RESULT_LABELS } from '@/lib/labels';
import { CHANGE_LABELS } from './compare-format';

export type MatrixFilter = CompareChange | 'all' | 'changed';

export const MATRIX_FILTERS: { value: MatrixFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'changed', label: 'Changed' },
  { value: 'regression', label: CHANGE_LABELS.regression },
  { value: 'fixed', label: CHANGE_LABELS.fixed },
  { value: 'still_failing', label: CHANGE_LABELS.still_failing },
];

export function parseMatrixFilter(value: string): MatrixFilter {
  return value === 'all' ||
    value === 'changed' ||
    (COMPARE_CHANGES as readonly string[]).includes(value)
    ? (value as MatrixFilter)
    : 'all';
}

export function filterMatrixRows(
  rows: readonly BuildMatrixRowDTO[],
  filter: MatrixFilter,
): BuildMatrixRowDTO[] {
  if (filter === 'all') return [...rows];
  if (filter === 'changed') return rows.filter((r) => r.change !== 'unchanged');
  return rows.filter((r) => r.change === filter);
}

/** `builds=3,5,8` of the address bar → ids (digits only, no repeats, at most `max`). */
export function parseBuildIds(value: string | null, max: number): number[] {
  if (!value) return [];
  const ids = value
    .split(',')
    .map((v) => (/^[1-9]\d{0,9}$/.test(v) ? Number(v) : NaN))
    .filter((n) => Number.isInteger(n));
  return [...new Set(ids)].slice(0, max);
}

/** 0.8532 → "85.3%"; null (nothing has a verdict) → "—". */
export function formatRate(rate: number | null): string {
  return rate === null ? '—' : `${Math.round(rate * 1000) / 10}%`;
}

const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** One line per case: the result on each build, then what changed. */
export function matrixCsv(data: BuildMatrixDTO, rows: readonly BuildMatrixRowDTO[]): string {
  const lines = [['Case', 'Title', 'Suite', ...data.builds.map((b) => b.name), 'Change']];
  for (const r of rows) {
    lines.push([
      r.displayId,
      r.title,
      r.suite,
      ...r.results.map((s) => (s ? RESULT_LABELS[s] : '')),
      CHANGE_LABELS[r.change],
    ]);
  }
  return lines.map((l) => l.map(esc).join(',')).join('\n') + '\n';
}
