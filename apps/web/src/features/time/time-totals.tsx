'use client';

import type { RunTimeDTO } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { formatDuration } from '@/features/runs/time';

/** Hands-on, waiting and logged time added up. */
export const totalSeconds = (time: RunTimeDTO) =>
  time.elapsedSec + time.waitingSec + time.loggedSec;

/** "Hands-on 1h 20m · Waiting 15m · Logged 30m" with the total in front; empty when nothing was timed. */
export function TimeTotals({ time }: { time: RunTimeDTO }) {
  const t = useT();
  const total = totalSeconds(time);
  if (total === 0)
    return <span className="text-muted-foreground">{t('No time recorded yet')}</span>;
  return (
    <span className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
      <span className="font-semibold">{formatDuration(total)}</span>
      <span className="text-muted-foreground">
        {t('Hands-on')} {formatDuration(time.elapsedSec)}
      </span>
      <span className="text-muted-foreground">
        {t('Waiting')} {formatDuration(time.waitingSec)}
      </span>
      <span className="text-muted-foreground">
        {t('Logged')} {formatDuration(time.loggedSec)}
      </span>
    </span>
  );
}
