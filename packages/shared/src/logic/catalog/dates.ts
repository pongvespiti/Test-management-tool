/** Plain calendar dates, `YYYY-MM-DD`. They compare as text; no time zone may move them. */

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
/** The time zone that is furthest ahead, UTC+14. */
const FURTHEST_AHEAD_MS = 14 * HOUR_MS;

/** Whole days from `from` to `to`; negative when `to` is earlier. */
export function calendarDaysBetween(from: string, to: string): number {
  return Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);
}

/** `date` moved by whole days. */
export function shiftCalendarDate(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00.000Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The latest date it is anywhere on earth, so nobody's today counts as the future. */
export function latestCalendarDate(now: Date): string {
  return new Date(now.getTime() + FURTHEST_AHEAD_MS).toISOString().slice(0, 10);
}
