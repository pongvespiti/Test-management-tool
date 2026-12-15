'use client';

import type { TestCaseDTO } from '@tmt/shared';
import { MessageSquareWarning } from 'lucide-react';
import { useId, useState } from 'react';
import { REVIEW_BUTTON } from '@/features/cases/review-dialogs';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { pluralize } from '@/lib/format';
import { translateNow, useT } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useReviewDecision } from '@/services/shared-steps';

/** One note for every ticked case: each goes back to Draft and the author sees the note. */
export function BulkSendBackDialog({
  cases,
  onClose,
  onDone,
}: {
  cases: readonly TestCaseDTO[];
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const decide = useReviewDecision(projectId);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const noteId = useId();

  const send = async () => {
    if (note.trim() === '') {
      setError(t('Say what needs to change'));
      return;
    }
    let sent = 0;
    try {
      for (const c of cases) {
        await decide.mutateAsync({ caseId: c.id, decision: 'request_changes', note });
        sent++;
      }
      notifySuccess(translateNow('Sent back {cases}.', { cases: pluralize(sent, 'case') }));
      onDone();
    } catch (err) {
      notifyError(
        err,
        sent > 0 ? translateNow('Sent back {sent}, then failed', { sent }) : 'Could not send back',
      );
      if (sent > 0) onDone();
    }
  };

  return (
    <Dialog open onOpenChange={(open) => !open && !decide.isPending && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {t('Send back {cases} with a note', { cases: pluralize(cases.length, 'case') })}
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-2">
          <Label htmlFor={noteId} className={error ? 'text-destructive' : undefined}>
            {t('What needs to change?')}
          </Label>
          <Textarea
            id={noteId}
            rows={4}
            maxLength={5000}
            autoFocus
            aria-invalid={!!error}
            value={note}
            onChange={(e) => {
              setNote(e.currentTarget.value);
              setError(null);
            }}
          />
          <p className="text-xs text-muted-foreground">
            {t('Required — the authors see it in the cases’ comments')}
          </p>
          {error && <p className="text-xs text-destructive">{error}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={onClose} disabled={decide.isPending}>
            {t('Cancel')}
          </Button>
          <Button
            type="button"
            className={REVIEW_BUTTON.requestChanges}
            loading={decide.isPending}
            onClick={() => void send()}
          >
            <MessageSquareWarning /> {t('Send back with a note')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
