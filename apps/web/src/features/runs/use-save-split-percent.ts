import { useCallback, useEffect, useRef } from 'react';
import { notifyError } from '@/lib/notify';
import { useSavePreferences } from '@/services/auth';
import type { SplitCommitSource } from './split-resizer';

/** Quiet time after the last key press before the share is saved. */
const KEY_SAVE_DELAY_MS = 600;

/**
 * Saves the person's chosen list share (whole percent) with their other preferences. A released
 * drag saves at once; key presses wait until the person stops, so holding an arrow key sends one
 * request. A share still waiting when the page closes is sent then.
 */
export function useSaveSplitPercent() {
  const { mutate } = useSavePreferences();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = useRef<number | null>(null);

  const flush = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
    const percent = pending.current;
    pending.current = null;
    if (percent === null) return;
    mutate(
      { runListPercent: Math.round(percent) },
      { onError: (err) => notifyError(err, 'Could not save the list width') },
    );
  }, [mutate]);

  const commit = useCallback(
    (percent: number, source: SplitCommitSource) => {
      pending.current = percent;
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      if (source === 'pointer') flush();
      else timer.current = setTimeout(flush, KEY_SAVE_DELAY_MS);
    },
    [flush],
  );

  useEffect(() => flush, [flush]);
  return commit;
}
