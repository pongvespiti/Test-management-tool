import { addDays } from '../reports/report-dates.js';

export type DueState = 'overdue' | 'due_soon';

const MS_PER_DAY = 86_400_000;

/** `YYYY-MM-DD` of a date column value (stored at midnight UTC). */
export const dateKey = (d: Date): string => d.toISOString().slice(0, 10);

/** Overdue when `due` is before `today`; due soon when it is within `aheadDays` days after it. */
export function dueState(due: string, today: string, aheadDays: number): DueState | null {
  if (due < today) return 'overdue';
  return due <= addDays(today, aheadDays) ? 'due_soon' : null;
}

/** Whole days between `since` and `now` (never negative). */
export function wholeDaysSince(since: Date, now: Date): number {
  return Math.max(0, Math.floor((now.getTime() - since.getTime()) / MS_PER_DAY));
}

/** The moment `days` days before `now`. */
export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * MS_PER_DAY);
}
