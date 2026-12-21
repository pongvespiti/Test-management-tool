import type { ReadinessDTO, ReadinessState } from '@tmt/shared';
import { formatDate, pluralize } from '@/lib/format';
import { GRAY, GREEN, ORANGE, RED, type Tone } from '@/lib/status';
import { translateNow } from '@/lib/i18n';

/** English texts; the card translates them where they are drawn (`t(READINESS_LABELS[state])`). */
export const READINESS_LABELS: Record<ReadinessState, string> = {
  no_cases: 'No cases',
  done: 'All tested',
  no_deadline: 'No end date',
  on_track: 'On track',
  at_risk: 'At risk',
  overdue: 'Overdue',
};

export const READINESS_TONES: Record<ReadinessState, Tone> = {
  no_cases: GRAY,
  done: GREEN,
  no_deadline: GRAY,
  on_track: GREEN,
  at_risk: ORANGE,
  overdue: RED,
};

/** `3 days before` / `on` / `2 days after` the end date for a projected finish. */
function against(projected: string, end: string): string {
  const late = Math.round(
    (Date.parse(`${projected}T00:00:00Z`) - Date.parse(`${end}T00:00:00Z`)) / 86_400_000,
  );
  if (late === 0) return translateNow('on the end date');
  return late < 0
    ? translateNow('{days} before the end date', { days: pluralize(-late, 'day') })
    : translateNow('{days} after the end date', { days: pluralize(late, 'day') });
}

/** "Finishes on 5 Dec, 2 days before the end date (7 Dec)." for a release that has both dates. */
function projectedAgainstEnd(r: ReadinessDTO): string {
  return translateNow(
    'At the pace of the last 7 days the testing finishes on {date}, {against} ({end}).',
    {
      date: formatDate(r.projectedDate),
      against: against(r.projectedDate!, r.endDate!),
      end: formatDate(r.endDate),
    },
  );
}

/** One sentence that says what the state means for this release. */
export function readinessMessage(r: ReadinessDTO): string {
  switch (r.state) {
    case 'no_cases':
      return translateNow('There are no test cases in the open test plans yet.');
    case 'done':
      return translateNow('Every case of the open test plans has a result.');
    case 'no_deadline':
      return r.projectedDate
        ? translateNow(
            'At the pace of the last 7 days the testing finishes on {date}. Set an end date on the release to see whether that is in time.',
            { date: formatDate(r.projectedDate) },
          )
        : translateNow(
            'Set an end date on the release to see whether the testing will finish in time.',
          );
    case 'on_track':
      return projectedAgainstEnd(r);
    case 'at_risk':
      return r.projectedDate
        ? projectedAgainstEnd(r)
        : translateNow(
            'Nothing was tested in the last 7 days, so no finish date can be projected. The end date is {date}.',
            { date: formatDate(r.endDate) },
          );
    case 'overdue':
      return translateNow(
        r.remaining === 1
          ? 'The end date ({date}) passed {days} ago and {cases} still has no result.'
          : 'The end date ({date}) passed {days} ago and {cases} still have no result.',
        {
          date: formatDate(r.endDate),
          days: pluralize(-r.daysLeft!, 'day'),
          cases: pluralize(r.remaining, 'case'),
        },
      );
  }
}
