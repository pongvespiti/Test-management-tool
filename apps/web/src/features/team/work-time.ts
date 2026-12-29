import { formatMinutes } from '@tmt/shared';
import { formatMinutes as formatThai } from '@/features/sessions/session-format';
import { getCurrentLocale } from '@/lib/i18n/current';

/** Estimated work as the rest of the app writes it; in Thai with Thai units. '' for none. */
export function workTime(minutes: number | null | undefined): string {
  if (!minutes) return '';
  return getCurrentLocale() === 'th' ? formatThai(minutes) : formatMinutes(minutes);
}
