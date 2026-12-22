import { format, type Locale } from 'date-fns';
import { th } from 'date-fns/locale';
import { getCurrentLocale, type CurrentLocale } from '@/lib/i18n/current';

/**
 * How dates read in each language: English `Dec 16, 2026`, Thai `16 ธ.ค. 2026` (Thai month names,
 * the year stays A.D. like the controlled forms). Exports and CSV files keep their own formats.
 */
const DATE_PATTERNS = {
  date: { en: 'MMM d, yyyy', th: 'd MMM yyyy' },
  dateTime: { en: 'MMM d, yyyy HH:mm', th: 'd MMM yyyy HH:mm' },
  /** Day first with the time, as in the approved evidence mockup: `16 Dec 2026, 10:42` / `16 ธ.ค. 2026 10:42`. */
  dateTimeDayFirst: { en: 'd MMM yyyy, HH:mm', th: 'd MMM yyyy HH:mm' },
  dayMonth: { en: 'MMM d', th: 'd MMM' },
  monthYear: { en: 'MMMM yyyy', th: 'MMMM yyyy' },
  weekdayDate: { en: 'EEE, MMM d, yyyy', th: 'EEE d MMM yyyy' },
} as const satisfies Record<string, Record<CurrentLocale, string>>;

export type DatePattern = keyof typeof DATE_PATTERNS;

/** The date-fns locale with the month and day names of a language; undefined = English. */
export const dateFnsLocale = (locale: CurrentLocale): Locale | undefined =>
  locale === 'th' ? th : undefined;

/** A date in the language in use (or the one given), e.g. `formatLocalDate(d, 'date')`. */
export function formatLocalDate(
  date: Date,
  pattern: DatePattern,
  locale: CurrentLocale = getCurrentLocale(),
): string {
  return format(date, DATE_PATTERNS[pattern][locale], { locale: dateFnsLocale(locale) });
}
