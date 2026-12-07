import { format, formatDistanceToNow, isValid, parseISO } from 'date-fns';
import { th } from 'date-fns/locale/th';
import { getCurrentLocale } from '@/lib/i18n/current';
import { TH_NOUNS } from '@/lib/i18n/th/nouns';

function toDate(value: string): Date {
  return parseISO(value);
}

/** `Oct 21, 2026` (accepts ISO date-time or `YYYY-MM-DD`). */
export function formatDate(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  return isValid(d) ? format(d, 'MMM d, yyyy') : '—';
}

/** `Nov 29, 2026 – Dec 20, 2026` (a missing side is `…`); null when both dates are missing. */
export function formatDateSpan(
  start: string | null | undefined,
  end: string | null | undefined,
): string | null {
  if (!start && !end) return null;
  return `${start ? formatDate(start) : '…'} – ${end ? formatDate(end) : '…'}`;
}

/** `Oct 21, 2026 14:05`. */
export function formatDateTime(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  return isValid(d) ? format(d, 'MMM d, yyyy HH:mm') : '—';
}

/** `3 hours ago` (`3 ชั่วโมงที่แล้ว` while the app is in Thai). */
export function formatRelative(value: string | null | undefined): string {
  if (!value) return '—';
  const d = toDate(value);
  if (!isValid(d)) return '—';
  const locale = getCurrentLocale() === 'th' ? th : undefined;
  return formatDistanceToNow(d, { addSuffix: true, ...(locale && { locale }) });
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
