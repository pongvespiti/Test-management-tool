import { isValid, parseISO } from 'date-fns';
import { formatLocalDate } from '@/lib/date-format';
import { translateNow } from '@/lib/i18n';
import { getCurrentLocale } from '@/lib/i18n/current';
import { relativeTimeText } from '@/lib/relative-time';
import { TH_NOUNS } from '@/lib/i18n/th/nouns';

function toDate(value: string): Date {
  return parseISO(value);
}

/** `Oct 21, 2026` / `21 ต.ค. 2026` (accepts ISO date-time or `YYYY-MM-DD`). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  return isValid(d) ? formatLocalDate(d, 'date') : '—';
}

/** `Dec 10` (`10 ธ.ค.`) in the current year, `Dec 10, 2027` otherwise. */
export function formatShortDate(value: string | null | undefined, now = new Date()): string {
  if (!value) return '—';
  const d = toDate(value);
  if (!isValid(d)) return '—';
  return formatLocalDate(d, d.getFullYear() === now.getFullYear() ? 'dayMonth' : 'date');
}

/** `Nov 29, 2026 – Dec 20, 2026` (a missing side is `…`); null when both dates are missing. */
export function formatDateSpan(
  start: string | null | undefined,
  end: string | null | undefined,
): string | null {
  if (!start && !end) return null;
  return `${start ? formatDate(start) : '…'} – ${end ? formatDate(end) : '…'}`;
}

/** `Oct 21, 2026 14:05` / `21 ต.ค. 2026 14:05`. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  return isValid(d) ? formatLocalDate(d, 'dateTime') : '—';
}

/** `16 Dec 2026, 10:42` / `16 ธ.ค. 2026 10:42`: the day-first stamp under an uploaded file. */
export function formatUploadStamp(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  return isValid(d) ? formatLocalDate(d, 'dateTimeDayFirst') : '—';
}

/** `3 days ago` (`3 วันที่แล้ว` while the app is in Thai): short, always one line. */
export function formatRelative(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  if (!isValid(d)) return '—';
  return relativeTimeText(d, Date.now(), translateNow);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '—';
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let v = bytes / 1024;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024;
    i++;
  }
  return `${v < 10 ? v.toFixed(1) : Math.round(v)} ${units[i]}`;
}

/**
 * A lead-in word and what follows, as one phrase: "Group by Status", but `จัดกลุ่มตามสถานะ` in Thai
 * (no gap between two Thai words, a gap when either side is Latin: `จัดกลุ่มตาม Build`).
 */
export function joinPhrase(lead: string, tail: string): string {
  const thai = /[\u0E00-\u0E7F]/;
  return thai.test(lead.slice(-1)) && thai.test(tail.charAt(0))
    ? `${lead}${tail}`
    : `${lead} ${tail}`;
}

/**
 * `2 cases` — or `2 เคส` when the language in use is Thai, which has one word for every count. A noun
 * with no Thai word stays English. Needs the language kept up to date by `LocaleProvider`, so a file
 * that calls it must also use `useT()` (a test checks) to be redrawn when the language changes.
 */
export function pluralize(count: number, singular: string, plural = `${singular}s`): string {
  const n = count.toLocaleString('en-US');
  if (getCurrentLocale() === 'th') {
    const word = TH_NOUNS[singular];
    if (word) return `${n} ${word}`;
  }
  return `${n} ${count === 1 ? singular : plural}`;
}

/** Avatar initials: `Somchai Jaidee` → `SJ`, `admin` → `AD`. */
export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? '?';
  const second = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? '') : (parts[0]?.[1] ?? '');
  return `${first}${second}`.toUpperCase();
}

export function formatNumber(n: number): string {
  return n.toLocaleString('en-US');
}

/** Percent helper lives in the shared contract (same output in API exports and UI). */
export { formatPercent } from '@tmt/shared';
