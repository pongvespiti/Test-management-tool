'use client';

import { runCanChangeHands, type TopicRunDTO } from '@tmt/shared';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

/** Beside the state of a run: the button that hands it out, or why there is none. */
export function RunAction({ run, onAssign }: { run: TopicRunDTO; onAssign: () => void }) {
  const t = useT();
  // A finished run is not handed out again: its state says enough.
  if (run.state === 'done') return null;
  if (!runCanChangeHands(run)) {
    return (
      <span className="text-right text-[12px] leading-4 text-muted-foreground">
        {t('Plan completed')}
      </span>
    );
  }
  return (
    <Button size="sm" variant="outline" onClick={onAssign}>
      {run.tester ? t('Change|button') : t('Assign')}
    </Button>
  );
}
