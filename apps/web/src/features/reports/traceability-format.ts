import { type TraceabilityDTO } from '@tmt/shared';
import { REQUIREMENT_SOURCE_LABELS, RESULT_LABELS } from '@/lib/labels';
import { toCsv } from '@/lib/save-file';

/** What a reference row shows: everything, anything that needs a look, or one reason. */
export const TRACE_STATES = [
  'all',
  'attention',
  'no_case',
  'failing',
  'open_defects',
  'never_run',
  'needs_review',
  'covered',
] as const;
export type TraceFilter = (typeof TRACE_STATES)[number];

export const TRACE_STATE_LABELS: Record<TraceFilter, string> = {
  all: 'All references',
  attention: 'Needs attention',
  no_case: 'No case',
  failing: 'Failing',
  open_defects: 'Open defects',
  never_run: 'Never run',
  needs_review: 'Requirement changed',
  covered: 'Covered and passing',
};

export function parseTraceState(value: string | null): TraceFilter {
  return (TRACE_STATES as readonly string[]).includes(value ?? '') ? (value as TraceFilter) : 'all';
}

type Row = TraceabilityDTO['rows'][number];

const STATE_TEST: Record<Exclude<TraceFilter, 'all'>, (r: Row) => boolean> = {
  attention: (r) => needsAttention(r),
  no_case: (r) => r.counts.total === 0,
  failing: (r) => r.counts.failed > 0,
  open_defects: (r) => r.openDefects > 0,
  never_run: (r) => r.counts.neverRun > 0,
  needs_review: (r) => r.requirement?.needsReview === true,
  covered: (r) => r.counts.total > 0 && !needsAttention(r),
};

export interface TraceFilters {
  q: string;
  /** Suite id: rows with at least one case of that suite. */
  suiteId: number | null;
  /** Requirement source; `none` = references only written in cases. */
  source: string | null;
  state: TraceFilter;
}

/** Rows matching every filter (text in the reference, requirement title, case ids and titles). */
export function filterTraceRows(rows: readonly Row[], f: TraceFilters): Row[] {
  const q = f.q.trim().toLowerCase();
  return rows.filter((r) => {
    if (f.state !== 'all' && !STATE_TEST[f.state](r)) return false;
    if (f.suiteId !== null && !r.cases.some((c) => c.suite.id === f.suiteId)) return false;
    if (f.source !== null && (r.requirement?.source ?? 'none') !== f.source) return false;
    if (!q) return true;
    return [
      r.reference,
      r.requirement?.title ?? '',
      ...r.cases.flatMap((c) => [c.displayId, c.title]),
    ].some((text) => text.toLowerCase().includes(q));
  });
}

/** Suites and requirement sources present in the report (choices of the filters). */
export function traceChoices(rows: readonly Row[]) {
  const suites = new Map<number, string>();
  const sources = new Set<string>();
  for (const r of rows) {
    sources.add(r.requirement?.source ?? 'none');
    for (const c of r.cases) suites.set(c.suite.id, c.suite.name);
  }
  return {
    suites: [...suites].map(([id, name]) => ({ value: String(id), label: name })),
    sources: [...sources],
  };
}

/** Rows that need a look: no case at all, a failed case, an open defect, or nothing run yet. */
export function needsAttention(row: TraceabilityDTO['rows'][number]): boolean {
  return (
    row.counts.total === 0 ||
    row.requirement?.needsReview === true ||
    row.counts.failed > 0 ||
    row.openDefects > 0 ||
    row.counts.neverRun > 0
  );
}

/** One line per reference and case (a requirement without cases gets one line): the export. */
export function traceabilityCsv(data: Pick<TraceabilityDTO, 'rows'>): string {
  const rows: (string | number)[][] = [
    [
      'Reference',
      'Requirement',
      'Source',
      'Jira status',
      'Case',
      'Title',
      'Suite',
      'Latest result',
      'Defects',
    ],
  ];
  for (const r of data.rows) {
    const defects = r.defects.map((d) => d.key).join(' ');
    const head = [
      r.reference,
      r.requirement?.title ?? '',
      r.requirement ? REQUIREMENT_SOURCE_LABELS[r.requirement.source] : '',
      r.requirement?.externalStatus ?? '',
    ];
    if (r.cases.length === 0) rows.push([...head, '', '', '', 'No case', defects]);
    for (const c of r.cases) {
      rows.push([
        ...head,
        c.displayId,
        c.title,
        c.suite.name,
        c.status ? RESULT_LABELS[c.status] : 'Never run',
        defects,
      ]);
    }
  }
  return toCsv(rows);
}
