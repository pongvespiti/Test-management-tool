import { isRunOverdue, type RunDTO } from '@tmt/shared';
import { format } from 'date-fns';

export interface RunDue {
  date: string;
  /** The shared rule (`isRunOverdue`): past the due date, cases untested, plan not completed. */
  overdue: boolean;
}

/** Due date of a run and whether it is overdue (`today` = `YYYY-MM-DD`, default: this computer's day). */
export function runDue(
  run: Pick<RunDTO, 'dueDate' | 'counts' | 'planStatus'>,
  today = format(new Date(), 'yyyy-MM-dd'),
): RunDue | null {
  if (!run.dueDate) return null;
  return { date: run.dueDate, overdue: isRunOverdue(run, today) };
}
