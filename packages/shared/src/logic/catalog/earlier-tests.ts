/**
 * What counts as an earlier test of a unit, and what its cases say. A run belongs to its class and
 * its set: a class is not tested because another one has the same four IDs.
 */
import type { CatalogTestState, ResultStatus } from '../../enums';

/** Cases of one run by result; a result nobody has may be left out. */
export type CaseCounts = Partial<Record<ResultStatus, number>>;

/** A run that is Blocked, N/T or N/A in every case tested nothing. */
export const TESTED_STATUSES = ['ok', 'ok_cond', 'ng'] as const satisfies readonly ResultStatus[];

const countOf = (counts: CaseCounts, ...statuses: readonly ResultStatus[]): number =>
  statuses.reduce((sum, status) => sum + (counts[status] ?? 0), 0);

/** `setId`: of the link; a reading that waits, was turned down or was only copied has none. */
export const isEarlierTest = (setId: number | null, counts: CaseCounts): boolean =>
  setId !== null && countOf(counts, ...TESTED_STATUSES) > 0;

/** The first state that fits, with the cases it speaks of. */
export function earlierTestState(
  counts: CaseCounts,
  { planCompleted }: { planCompleted: boolean },
): { state: CatalogTestState; cases: number } {
  const ng = countOf(counts, 'ng');
  if (ng > 0) return { state: 'ng', cases: ng };
  const open = countOf(counts, 'untested', 'blocked');
  if (open > 0)
    return planCompleted ? { state: 'no_result', cases: open } : { state: 'in_progress', cases: 0 };
  const nt = countOf(counts, 'nt');
  if (nt > 0) return { state: 'nt', cases: nt };
  const conditional = countOf(counts, 'ok_cond');
  if (conditional > 0) return { state: 'ok_cond', cases: conditional };
  return { state: 'done', cases: 0 };
}

export interface TestDay {
  runId: number;
  /** Calendar date of the test; null = the run has none. */
  testedOn: string | null;
  /** Calendar date on which the unit was recorded. */
  recordedOn: string;
}

/** Newest first: by test date, without one by the day the unit was recorded, then by run id. */
export function compareTests(a: TestDay, b: TestDay): number {
  const [dayA, dayB] = [a, b].map((t) => t.testedOn ?? t.recordedOn) as [string, string];
  if (dayA !== dayB) return dayA < dayB ? 1 : -1;
  return b.runId - a.runId;
}
