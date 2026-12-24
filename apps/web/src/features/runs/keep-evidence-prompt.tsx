'use client';

import { useRef, useState } from 'react';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';

/**
 * Asked when the "New defect" dialog is left without creating the defect after files were added in
 * it: those files were already saved as evidence of the step. Keep is the default; Esc goes back to
 * the form. When typed text would be lost too, the same question says so and going back is the
 * default.
 */
export function KeepEvidencePrompt({
  open,
  count,
  step,
  typed,
  onStay,
  onKeep,
  onRemove,
}: {
  open: boolean;
  count: number;
  /** 1-based step number shown to the tester. */
  step: number;
  /** Text was typed in the form and goes with it: said here, with a button back to the form. */
  typed: boolean;
  onStay: () => void;
  onKeep: () => void;
  /** Deletes the files; the prompt is locked until it settles. */
  onRemove: () => Promise<unknown> | void;
}) {
  const t = useT();
  const keep = useRef<HTMLButtonElement>(null);
  const back = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const remove = () => {
    if (busy) return;
    setBusy(true);
    void Promise.resolve(onRemove()).finally(() => setBusy(false));
  };
  return (
    <AlertDialog open={open} onOpenChange={(o) => !o && !busy && onStay()}>
      <AlertDialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          // With typed text at stake, Enter goes back to the form instead of closing it.
          (typed ? back : keep).current?.focus();
        }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('Keep {files} as evidence of Step {n}?', {
              files: pluralize(count, 'file'),
              n: step,
            })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('They were saved to the run case when you added them. Remove deletes them again.')}
            {typed && ` ${t('The defect is not created and what you typed will be lost.')}`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          {typed && (
            <Button
              ref={back}
              type="button"
              variant="ghost"
              className="sm:mr-auto"
              disabled={busy}
              onClick={onStay}
            >
              {t('Keep editing')}
            </Button>
          )}
          <Button type="button" variant="outline" disabled={busy} onClick={remove}>
            {t('Remove')}
          </Button>
          <Button ref={keep} type="button" disabled={busy} onClick={onKeep}>
            {t('Keep')}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
