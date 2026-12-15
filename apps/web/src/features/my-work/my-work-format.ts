import { type MyWorkDTO, type MyWorkRange } from '@tmt/shared';
import { DEFECT_SEVERITY_LABELS } from '@/lib/labels';
import { addDays, addMonths, format, parseISO, startOfMonth } from 'date-fns';
import type { CurrentLocale } from '@/lib/i18n/current';
import { formatLocalDate } from '@/lib/date-format';
import { countsSummary } from '@/components/common/stacked-progress';
import { formatDuration } from '@/features/runs/time';

/** `YYYY-MM-DD` moved by `n` calendar days (local calendar, no time zone involved). */
export function shiftDate(date: string, n: number): string {
  return format(addDays(parseISO(date), n), 'yyyy-MM-dd');
}

/** The first day of the period before (`-1`) or after (`1`) the one starting on `from`. */
export function shiftPeriod(range: MyWorkRange, from: string, direction: -1 | 1): string {
  if (range === 'month')
    return format(startOfMonth(addMonths(parseISO(from), direction)), 'yyyy-MM-dd');
  return shiftDate(from, direction * (range === 'week' ? 7 : 1));
}

/**
 * `Thu, Oct 22, 2026` for a day; `Oct 19 – Oct 25, 2026` for a week; `October 2026` for a month
 * (in Thai `พฤ. 22 ต.ค. 2026`, `19 ต.ค. – 25 ต.ค. 2026`, `ตุลาคม 2026`).
 */
export function periodTitle(
  range: MyWorkRange,
  from: string,
  to: string,
  locale?: CurrentLocale,
): string {
  if (range === 'day') return formatLocalDate(parseISO(from), 'weekdayDate', locale);
  if (range === 'month') return formatLocalDate(parseISO(from), 'monthYear', locale);
  const start = parseISO(from);
  const end = parseISO(to);
  const sameYear = start.getFullYear() === end.getFullYear();
  const first = formatLocalDate(start, sameYear ? 'dayMonth' : 'date', locale);
  return `${first} – ${formatLocalDate(end, 'date', locale)}`;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Plain text for a work report: what was tested, by release / build, defects, what is left. */
export function summaryText(data: MyWorkDTO, projectName: string): string {
  const { summary, assigned } = data;
  const lines = [
    `Work summary — ${periodTitle(data.range, data.from, data.to, 'en')} — ${data.user.displayName}`,
    `Project: ${projectName}`,
    '',
  ];
  if (summary.executed === 0) {
    lines.push('No test results recorded in this period.');
    if (summary.loggedSec > 0) lines.push(`Time logged: ${formatDuration(summary.loggedSec)}`);
  } else {
    lines.push(
      `Tested ${plural(summary.executed, 'case')}: ${countsSummary(summary.counts)}`,
      `Time spent: ${formatDuration(summary.elapsedSec + summary.waitingSec + summary.loggedSec)}`,
    );
    if (summary.waitingSec > 0 || summary.loggedSec > 0) {
      lines.push(
        `  Hands-on ${formatDuration(summary.elapsedSec)}, waiting ${formatDuration(summary.waitingSec)}, logged ${formatDuration(summary.loggedSec)}`,
      );
    }
    if (summary.groups.length > 0) {
      lines.push('', 'By release / build:');
      for (const g of summary.groups) {
        const where = [g.release?.name ?? 'No release', g.build?.name].filter(Boolean).join(' · ');
        lines.push(`- ${where}: ${plural(g.executed, 'case')} (${countsSummary(g.counts)})`);
      }
    }
  }
  if (summary.defects.length > 0) {
    lines.push('', `Defects reported (${summary.defects.length}):`);
    for (const d of summary.defects) {
      lines.push(`- ${d.key} ${d.title} [${DEFECT_SEVERITY_LABELS[d.severity]}]`);
    }
  }
  lines.push(
    '',
    `Still waiting: ${assigned.untested} untested, ${assigned.ng} NG, ${assigned.blocked} blocked`,
  );
  return lines.join('\n');
}
