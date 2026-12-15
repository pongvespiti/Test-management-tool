import { NOT_STUCK_DEFECT_STATUSES, type DefectStatus } from '../enums';

const DAY_MS = 86_400_000;

/** Whole days since `createdAt` (0 on the day it was reported; never negative). */
export function defectAgeDays(createdAt: string | Date, now: Date): number {
  const ms = now.getTime() - new Date(createdAt).getTime();
  return Math.max(0, Math.floor(ms / DAY_MS));
}

/** Defects created before this moment are open "longer than `stuckDays` days". */
export function stuckCutoff(stuckDays: number, now: Date): Date {
  return new Date(now.getTime() - stuckDays * DAY_MS);
}

/** Whether the status can count as stuck at all (Closed and Rejected never do). */
export function canBeStuck(status: DefectStatus): boolean {
  return !(NOT_STUCK_DEFECT_STATUSES as readonly DefectStatus[]).includes(status);
}

/** Open longer than `stuckDays` days, counted from when it was reported. */
export function isDefectStuck(
  defect: { status: DefectStatus; createdAt: string | Date },
  stuckDays: number,
  now: Date,
): boolean {
  return canBeStuck(defect.status) && new Date(defect.createdAt) < stuckCutoff(stuckDays, now);
}
