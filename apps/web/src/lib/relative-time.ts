import type { TextValues } from '@/lib/i18n';

/** Text in the language in use: `translateNow`, or the `t` of a component. */
export type Translator = (text: string, values?: TextValues) => string;

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** Every text the short relative time can show (a test checks that each one has a Thai word). */
export const RELATIVE_TIME_TEXTS = [
  'just now',
  '{count} min ago',
  '{count} h ago',
  '1 day ago',
  '{count} days ago',
  '1 week ago',
  '{count} weeks ago',
  '1 month ago',
  '{count} months ago',
  '1 year ago',
  '{count} years ago',
] as const;

/**
 * A short, one-line "how long ago": `just now`, `5 min ago`, `11 h ago`, `3 days ago`, `2 weeks ago`,
 * `4 months ago`, `1 year ago` (`11 ชม. ที่แล้ว` in Thai). Units are rounded down. A time in the
 * future (a clock a little ahead of the server's) reads as `just now`.
 */
export function relativeTimeText(date: Date, now: number, translate: Translator): string {
  const age = now - date.getTime();
  if (age < MINUTE) return translate('just now');
  if (age < HOUR) return translate('{count} min ago', { count: Math.floor(age / MINUTE) });
  if (age < DAY) return translate('{count} h ago', { count: Math.floor(age / HOUR) });
  const days = Math.floor(age / DAY);
  if (days < 7) return counted(days, '1 day ago', '{count} days ago', translate);
  if (days < 30) return counted(Math.floor(days / 7), '1 week ago', '{count} weeks ago', translate);
  if (days < 365)
    return counted(Math.floor(days / 30), '1 month ago', '{count} months ago', translate);
  return counted(Math.floor(days / 365), '1 year ago', '{count} years ago', translate);
}

function counted(count: number, one: string, many: string, translate: Translator): string {
  return count === 1 ? translate(one) : translate(many, { count });
}
