/** Pure helpers of Reports › Release summary: URL state, chart rows and short labels. */
import {
  COUNT_ALL_STATUSES,
  DEFECT_SEVERITIES,
  type DefectSeverity,
  type ReleaseDTO,
  type ReleaseGateCriterion,
  type ReleaseSummaryDTO,
  type StatusCounts,
} from '@tmt/shared';
import { DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import { SEVERITY_DOTS } from '@/lib/status';
import type { Series } from './report-format';

/** Line colour of "still open after the build" (the primary blue). */
export const STILL_OPEN_COLOR = 'var(--chart-1)';
/** Bar colours of "Where defects come from". */
export const CLOSED_COLOR = '#2F9E44';
export const OPEN_COLOR = '#C92A2A';

/** Severity bars of "Defects per build", most severe at the bottom of the stack. */
export function severitySeries(): Series<DefectSeverity>[] {
  return DEFECT_SEVERITIES.map((s) => ({
    key: s,
    label: DEFECT_SEVERITY_LABELS[s],
    color: SEVERITY_DOTS[s],
  }));
}

/** The release of the address bar, else the active one, else the newest. */
export function pickRelease(
  requested: number | null,
  releases: readonly ReleaseDTO[],
): number | null {
  if (requested !== null && releases.some((r) => r.id === requested)) return requested;
  return (releases.find((r) => r.status === 'active') ?? releases[0])?.id ?? null;
}

/** URL value for the chosen "not counted" statuses. */
export function excludeValue(statuses: readonly string[]): string {
  return statuses.length === 0 ? COUNT_ALL_STATUSES : statuses.join(',');
}

/** Key of the value that labels the top of a severity segment (set on the topmost one only). */
export function topLabelKey(severity: DefectSeverity): string {
  return `top_${severity}`;
}

/**
 * Chart rows: one per build with new defects by severity and what was still open after it. The
 * count of new defects sits on the topmost non-empty segment (`top_<severity>`).
 */
export function chartRows(data: ReleaseSummaryDTO) {
  return data.perBuild.map((b) => {
    const top = DEFECT_SEVERITIES.toReversed().find((s) => b.bySeverity[s] > 0);
    return {
      name: b.name,
      builtDate: b.builtDate,
      found: b.found,
      stillOpen: b.stillOpen,
      ...b.bySeverity,
      ...(top && { [topLabelKey(top)]: b.found }),
    };
  });
}

/** Whole percent (rounded down like the gate), or "—". */
export function wholePercent(ratio: number | null): string {
  return ratio === null ? '—' : `${Math.floor(ratio * 100 + 1e-9)}%`;
}

/** Comparison sign of a criterion: "= 0" for a zero maximum, else ≤ / ≥. */
export function gateSign(c: Pick<ReleaseGateCriterion, 'kind' | 'threshold'>): string {
  if (c.kind === 'max') return c.threshold === 0 ? '=' : '≤';
  return '≥';
}

/** Actual value of a criterion as shown (percent criteria get "%"). */
export function gateActual(c: Pick<ReleaseGateCriterion, 'key' | 'actual'>): string {
  if (c.actual === null) return '—';
  return c.key === 'executedPct' || c.key === 'passRatePct' ? `${c.actual}%` : String(c.actual);
}

/** Threshold of a criterion as shown. */
export function gateThreshold(c: Pick<ReleaseGateCriterion, 'key' | 'threshold'>): string {
  return c.key === 'executedPct' || c.key === 'passRatePct'
    ? `${c.threshold}%`
    : String(c.threshold);
}

/** Share of the cases with a status, as "92% OK" parts (zero shares left out). */
export function progressParts(
  data: ReleaseSummaryDTO['progress'],
  labels: { ok: string; ng: string; blocked: string },
): string[] {
  if (data.total === 0) return [];
  const pct = (n: number) => Math.round((n / data.total) * 100);
  const parts: [number, string][] = [
    [data.counts.ok + data.counts.ok_cond, labels.ok],
    [data.counts.ng, labels.ng],
    [data.counts.blocked, labels.blocked],
  ];
  return parts.filter(([n]) => n > 0).map(([n, label]) => `${pct(n)}% ${label}`);
}

/**
 * The cases behind the gate pass rate: `passed` = OK + OK w/ cond., `verdicts` = passed + NG + Blocked
 * (cases with a verdict; Not tested, N/T and N/A are left out). Same bases as `passRateOf`.
 */
export function verdictCounts(counts: StatusCounts): { passed: number; verdicts: number } {
  const passed = counts.ok + counts.ok_cond;
  return { passed, verdicts: passed + counts.ng + counts.blocked };
}

/** Builds the figures cover: every build of the release, or the chosen ones. */
export function buildScope(
  data: Pick<ReleaseSummaryDTO, 'builds' | 'selectedBuildIds'>,
): { all: true; count: number } | { all: false; shown: number; count: number } {
  const count = data.builds.length;
  return data.selectedBuildIds.length === 0
    ? { all: true, count }
    : { all: false, shown: data.selectedBuildIds.length, count };
}
