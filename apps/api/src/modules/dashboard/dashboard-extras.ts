/**
 * Dashboard cards built from rows the service loads: progress per test topic, runs due soon or
 * overdue, and the requirement coverage summary. Pure functions, unit-tested.
 */
import {
  combinedTopicState,
  totalOf,
  type DashboardDueRunDTO,
  type DashboardRequirementsDTO,
  type DashboardTopicDTO,
  type StatusCounts,
  type TraceabilityDTO,
  type UserRef,
} from '@tmt/shared';
import { earliest, isOverdue, stateOf, sumCounts } from '../topics/topics.compute.js';
import { addDays } from '../reports/report-dates.js';

/** A run of the dashboard scope with what the cards need. */
export interface DashboardRunRow {
  id: number;
  code: string;
  scenario: string | null;
  planId: number;
  planDocNo: string;
  planCompleted: boolean;
  suiteId: number;
  suiteName: string;
  suiteTopic: string | null;
  suiteOrder: number;
  testerId: number | null;
  /** `YYYY-MM-DD` or null. */
  dueDate: string | null;
  counts: StatusCounts;
}

/** The topic of a suite: its `topic`, else its name. */
export const topicOf = (r: Pick<DashboardRunRow, 'suiteTopic' | 'suiteName'>): string =>
  r.suiteTopic?.trim() || r.suiteName;

/** One entry per topic, in suite order; due date and overdue look at runs not done in open plans. */
export function topicsOf(runs: readonly DashboardRunRow[], today: string): DashboardTopicDTO[] {
  const groups = new Map<string, { order: number; runs: DashboardRunRow[] }>();
  for (const run of runs) {
    const key = topicOf(run);
    const g = groups.get(key) ?? { order: run.suiteOrder, runs: [] };
    g.order = Math.min(g.order, run.suiteOrder);
    g.runs.push(run);
    groups.set(key, g);
  }
  return [...groups.entries()]
    .sort((a, b) => a[1].order - b[1].order || a[0].localeCompare(b[0]))
    .map(([topic, g]) => {
      const counts = sumCounts(g.runs.map((r) => r.counts));
      const state = combinedTopicState(g.runs.map((r) => stateOf(r.counts)));
      const open = g.runs.filter((r) => !r.planCompleted && stateOf(r.counts) !== 'done');
      const dueDate = earliest(open.map((r) => r.dueDate));
      return {
        topic,
        suites: new Set(g.runs.map((r) => r.suiteId)).size,
        runs: g.runs.length,
        counts,
        state,
        dueDate,
        overdue: open.length > 0 && isOverdue(dueDate, today, 'in_progress'),
      };
    });
}

/** Whole days from `from` to `to` (both `YYYY-MM-DD`). */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);
}

/**
 * Runs of open plans, not done, whose due date is today + `soonDays` or earlier — overdue first,
 * then by due date. `total` counts them all, `items` holds at most `limit`.
 */
export function dueRunsOf(
  runs: readonly DashboardRunRow[],
  testers: ReadonlyMap<number, UserRef>,
  today: string,
  soonDays: number,
  limit: number,
): { total: number; items: DashboardDueRunDTO[] } {
  const last = addDays(today, soonDays);
  const due = runs
    .filter(
      (r): r is DashboardRunRow & { dueDate: string } =>
        !r.planCompleted &&
        r.dueDate !== null &&
        r.dueDate <= last &&
        totalOf(r.counts) > 0 &&
        stateOf(r.counts) !== 'done',
    )
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate) || a.code.localeCompare(b.code));
  return {
    total: due.length,
    items: due.slice(0, limit).map((r) => ({
      id: r.id,
      code: r.code,
      scenario: r.scenario,
      planId: r.planId,
      planDocNo: r.planDocNo,
      topic: topicOf(r),
      tester: r.testerId === null ? null : (testers.get(r.testerId) ?? null),
      dueDate: r.dueDate,
      daysLeft: daysBetween(today, r.dueDate),
      counts: r.counts,
    })),
  };
}

const UNDECIDED = new Set<string>(['untested', 'nt']);

/** Status counts of the requirements of the table (references only written in cases are left out). */
export function requirementsSummary(data: TraceabilityDTO): DashboardRequirementsDTO {
  const summary: DashboardRequirementsDTO = {
    total: 0,
    passing: 0,
    failing: 0,
    inProgress: 0,
    notCovered: 0,
    needsReview: 0,
  };
  for (const row of data.rows) {
    if (!row.requirement) continue;
    summary.total += 1;
    if (row.requirement.needsReview) summary.needsReview += 1;
    if (row.cases.length === 0) summary.notCovered += 1;
    else if (row.counts.failed > 0) summary.failing += 1;
    else if (row.cases.some((c) => c.status === null || UNDECIDED.has(c.status)))
      summary.inProgress += 1;
    else summary.passing += 1;
  }
  return summary;
}
