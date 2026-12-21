import type { DefectSort, DefectStatus, FacetCounts, OptionsDTO } from '@tmt/shared';
import type { QuickView } from '@/components/common/quick-views';

type DefectViews = OptionsDTO['defectViews'];

/** Text of each quick view (the ids and their statuses come from the server). */
const VIEW_LABELS: Record<string, string> = {
  open: 'Open',
  in_progress: 'In progress',
  verify: 'To verify',
  closed: 'Closed',
};

/** Same members, any order. */
export function sameSet(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((x) => b.includes(x));
}

/** "All" then the server's views, each with the number of defects it shows. */
export function defectQuickViews(views: DefectViews, statusCounts?: FacetCounts): QuickView[] {
  const sum = (statuses: readonly string[]) =>
    statusCounts ? statuses.reduce((n, s) => n + (statusCounts[s] ?? 0), 0) : undefined;
  const all = statusCounts ? Object.values(statusCounts).reduce((n, c) => n + c, 0) : undefined;
  return [
    { id: 'all', label: 'All', count: all },
    ...views.map((v) => ({ id: v.id, label: VIEW_LABELS[v.id] ?? v.id, count: sum(v.statuses) })),
  ];
}

/** Id of the "Stuck > N days" pill (a filter of its own, not a status set). */
export const STUCK_VIEW = 'stuck';

/** The Stuck view starts with the longest-waiting defects on top, grouped by who holds them. */
export const STUCK_DEFAULT_SORT: DefectSort = 'oldest';

/** The orange "Stuck > N days" pill: N from the project, the count from the facets. */
export function stuckQuickView(days: number, count?: number): QuickView {
  return {
    id: STUCK_VIEW,
    label: 'Stuck > {n} days',
    labelValues: { n: days },
    count,
    tone: 'warning',
  };
}

/**
 * The pressed pill: "stuck" while the Stuck view is on, else the view the status filter matches
 * ("all" when none is set, `null` for any other mix).
 */
export function activeDefectView(
  views: DefectViews,
  status: readonly DefectStatus[],
  stuck = false,
) {
  if (stuck) return STUCK_VIEW;
  if (status.length === 0) return 'all';
  return views.find((v) => sameSet(v.statuses, status))?.id ?? null;
}

/** The statuses a view filters by. */
export function statusesOfView(views: DefectViews, id: string): DefectStatus[] {
  return [...(views.find((v) => v.id === id)?.statuses ?? [])];
}
