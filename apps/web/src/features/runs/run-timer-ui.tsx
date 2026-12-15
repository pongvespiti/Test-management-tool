'use client';

import { Pause, Play } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useRunTimerState, type RunTimer } from './run-timer';

/** Pause / Resume of every case timer of the run (header button). */
export function RunTimerButton({ timer }: { timer: RunTimer }) {
  const t = useT();
  const { paused } = useRunTimerState(timer);
  return (
    <Button
      variant={paused ? 'default' : 'outline'}
      aria-pressed={paused}
      onClick={() => (paused ? timer.resume() : timer.pause())}
    >
      {paused ? <Play /> : <Pause />}
      {paused ? t('Resume timers') : t('Pause all timers')}
    </Button>
  );
}

/** Whole minutes (at least 1) of an away time in seconds. */
export const awayMinutes = (seconds: number) => Math.max(1, Math.round(seconds / 60));

/**
 * Asks, when the person is back after the idle time, whether the time away counts as waiting
 * time (for example while a device was working). Closing the window counts nothing.
 */
export function AwayDialog({
  timer,
  onCount,
}: {
  timer: RunTimer;
  /** Seconds the person chose to count. */
  onCount: (seconds: number) => void;
}) {
  const t = useT();
  const { away } = useRunTimerState(timer);
  const open = away !== null && away.until !== null;
  const answer = (count: boolean) => {
    const seconds = timer.answerAway(count);
    if (count) onCount(seconds);
  };
  const minutes = awayMinutes(timer.awaySeconds());
  return (
    <Dialog open={open} onOpenChange={(o) => !o && answer(false)}>
      <DialogContent className="max-w-[440px]">
        <DialogHeader>
          <DialogTitle>{t('Welcome back')}</DialogTitle>
          <DialogDescription>
            {t(
              'The timer paused because nothing happened for {minutes}. Count this time as waiting time?',
              { minutes: pluralize(minutes, 'minute') },
            )}
          </DialogDescription>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">
          {t(
            'Waiting time is kept apart from the hands-on time of the case, for example while a device was busy.',
          )}
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={() => answer(false)}>
            {t("Don't count")}
          </Button>
          <Button onClick={() => answer(true)}>{t('Count as waiting time')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
