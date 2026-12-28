'use client';

import type { ResultStatus } from '@tmt/shared';
import { useRef } from 'react';
import { ResultBadge } from '@/components/common/badges';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { formatDateTime } from '@/lib/format';
import { RESULT_LABELS } from '@/lib/labels';
import { useOutbox } from './outbox-provider';
import type { UnsentResult } from './unsent-model';

function Side({ label, status, detail }: { label: string; status: ResultStatus; detail: string }) {
  return (
    <div className="grid grid-cols-[6.5rem_auto_minmax(0,1fr)] items-start gap-2 text-sm">
      <span className="text-muted-foreground">{label}</span>
      <ResultBadge status={status} />
      <span className="whitespace-pre-wrap break-words">{detail}</span>
    </div>
  );
}

/**
 * Somebody else recorded the case since it was opened: both results, and which one to keep. The
 * cursor starts on keeping theirs; closing does the same and writes nothing.
 */
export function ConflictDialog({
  entry,
  onDone,
}: {
  entry: UnsentResult | null;
  onDone: () => void;
}) {
  const t = useT();
  const outbox = useOutbox();
  const keepRef = useRef<HTMLButtonElement>(null);
  if (!entry?.theirs) return null;
  const { theirs, draft, runCaseId, displayId } = entry;
  const name = theirs.executedBy?.displayName ?? t('Somebody');
  const text = (actual: string | null, remark: string | null, notes: string[]) =>
    [actual, remark, ...notes].filter((s) => s?.trim()).join('\n') || t('No text');
  const keep = () => {
    outbox.keepTheirs(runCaseId);
    onDone();
  };

  return (
    <Dialog open onOpenChange={(open) => !open && keep()}>
      <DialogContent
        onOpenAutoFocus={(e) => {
          e.preventDefault();
          keepRef.current?.focus();
        }}
        // The Enter that was pressed to save must not answer: only a new press counts.
        onKeyDown={(e) => e.key === 'Enter' && e.repeat && e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{t('{name} already recorded {displayId}', { name, displayId })}</DialogTitle>
          <DialogDescription>
            {t(
              'The replaced result stays in the case history. Keeping theirs saves nothing: yours stays a draft on this computer until you save or delete it.',
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Side
            label={t('Result now')}
            status={theirs.status}
            detail={`${formatDateTime(theirs.executedAt)}\n${text(
              theirs.actualResult,
              theirs.remark,
              theirs.stepResults?.map((s) => s.actual) ?? [],
            )}`}
          />
          <Side
            label={t('Your result')}
            status={draft.status}
            detail={text(
              draft.actualResult,
              draft.remark,
              draft.stepResults.map((s) => s.actual),
            )}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              outbox.saveMine(runCaseId);
              onDone();
            }}
          >
            {t('Use my {status}', { status: RESULT_LABELS[draft.status] })}
          </Button>
          <Button ref={keepRef} type="button" onClick={keep}>
            {t('Keep {status} of {name}', { status: RESULT_LABELS[theirs.status], name })}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
