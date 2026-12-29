'use client';

import {
  EXECUTED_STATUSES,
  type BulkScope,
  type ExecutedStatus,
  type RunCaseDTO,
} from '@tmt/shared';
import { useRef, useState, type FormEvent } from 'react';
import { ResultButtons } from '@/components/common/result-buttons';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Textarea } from '@/components/ui/textarea';
import { translateNow, useT } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { pluralize } from '@/lib/format';

export interface BulkChoice {
  status: ExecutedStatus;
  scope: BulkScope;
  actualResult: string;
}

/**
 * One result for the selected cases: which result, whether results already recorded are replaced,
 * and one text for all of them. `cases` are those that can be set; `queued` counts the ones left
 * out because a result of theirs still waits on this computer.
 */
export function BulkResultDialog({
  cases,
  queued,
  pending,
  onSubmit,
  onClose,
}: {
  cases: readonly Pick<RunCaseDTO, 'status'>[];
  queued: number;
  pending: boolean;
  onSubmit: (choice: BulkChoice) => void;
  onClose: () => void;
}) {
  const t = useT();
  const [status, setStatus] = useState<ExecutedStatus | null>(null);
  const [picked, setPicked] = useState<BulkScope | null>(null);
  const [text, setText] = useState('');
  const [needsText, setNeedsText] = useState(false);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const total = cases.length;
  const untested = cases.filter((c) => c.status === 'untested').length;
  // Replacing is never chosen for the person.
  const scope: BulkScope | null =
    untested === total ? 'untested' : (picked ?? (untested > 0 ? 'untested' : null));
  const count = scope === 'untested' ? untested : total;
  const ready = status !== null && scope !== null && count > 0;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!ready) return;
    if (status === 'ng' && text.trim() === '') {
      setNeedsText(true);
      textRef.current?.focus();
      return;
    }
    onSubmit({ status, scope, actualResult: text.trim() });
  };

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{t('Set result')}</DialogTitle>
            <DialogDescription>
              {t('{cases} selected', { cases: pluralize(total + queued, 'case') })}
            </DialogDescription>
          </DialogHeader>
          {queued > 0 && (
            <p className="text-sm text-warning">
              {t('{cases} left out: a result still waits to be saved on this computer.', {
                cases: pluralize(queued, 'case'),
              })}
            </p>
          )}
          <ResultButtons
            value={status}
            onChange={(s) => setStatus(s as ExecutedStatus)}
            statuses={[...EXECUTED_STATUSES]}
          />
          {total === 0 ? null : untested === total ? (
            <p className="text-sm">{t('All selected cases are untested.')}</p>
          ) : (
            <RadioGroup
              aria-label={t('Which cases')}
              value={scope ?? ''}
              onValueChange={(v) => setPicked(v as BulkScope)}
              className="flex flex-col gap-2"
            >
              {untested > 0 && (
                <Label className="flex items-center gap-2 font-normal">
                  <RadioGroupItem value="untested" />
                  {t('Only the {cases} not tested yet', { cases: pluralize(untested, 'case') })}
                </Label>
              )}
              <Label className="flex items-center gap-2 font-normal">
                <RadioGroupItem value="all" />
                {t('Replace the results of all {cases}', { cases: pluralize(total, 'case') })}
              </Label>
            </RadioGroup>
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="bulk-actual">{t('Actual result (the same for every case)')}</Label>
            <Textarea
              id="bulk-actual"
              ref={textRef}
              rows={2}
              maxLength={20000}
              value={text}
              aria-invalid={needsText && text.trim() === ''}
              aria-describedby={needsText ? 'bulk-actual-error' : undefined}
              onChange={(e) => setText(e.currentTarget.value)}
            />
            {needsText && text.trim() === '' && (
              <p id="bulk-actual-error" role="alert" className="text-sm text-destructive">
                {translateNow('This result is NG: write what was wrong first')}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('Cancel')}
            </Button>
            <Button type="submit" disabled={!ready} loading={pending}>
              {status === null || scope === null
                ? t('Set result')
                : t('Set {cases} to {status}', {
                    cases: pluralize(count, 'case'),
                    status: translateNow(RESULT_LABELS[status]),
                  })}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
