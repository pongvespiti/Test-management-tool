/**
 * The one rule of "overdue" for test runs. Every screen, report and reminder asks here: a run of a
 * completed plan is closed and never overdue; reopening the plan brings it back.
 */
import type { PlanStatus } from '../enums';
import type { StatusCounts } from '../dto';

export interface DueRun {
  planStatus: PlanStatus;
  /** Result counts of the whole run (only `untested` is read). */
  counts: Pick<StatusCounts, 'untested'>;
}

/** Work is still left to do by a date: cases are untested and the plan is not completed. */
export function isRunOpen(run: DueRun): boolean {
  return run.planStatus !== 'completed' && run.counts.untested > 0;
}

/**
 * Past the due date while the run is open. Both dates are `YYYY-MM-DD` (compared as text); the run
 * is not overdue on the due date itself.
 */
export function isRunOverdue(run: DueRun & { dueDate: string | null }, today: string): boolean {
  return isRunOpen(run) && run.dueDate !== null && run.dueDate < today;
}
