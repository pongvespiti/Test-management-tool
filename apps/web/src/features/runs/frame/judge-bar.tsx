'use client';

import { JUDGEMENTS, type Judgement, type RunDTO } from '@tmt/shared';
import { FileChartColumn, Pencil } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { translateNow, useT } from '@/lib/i18n';
import { JUDGEMENT_LABELS } from '@/lib/labels';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { JUDGEMENT_TONES } from '@/lib/status';
import { useProject } from '@/providers/project-provider';
import { useUpdateRun } from '@/services/runs';

/**
 * The bar of a run whose cases are all tested: the judgement (asked once, with its note), the
 * report and the way back to the result of the case on screen.
 */
export function JudgeBar({ run, onEditCase }: { run: RunDTO; onEditCase: () => void }) {
  const t = useT();
  const { projectId } = useProject();
  const update = useUpdateRun(projectId);
  const [asking, setAsking] = useState<Judgement | null>(null);
  const [note, setNote] = useState('');

  const confirm = async () => {
    if (!asking) return;
    try {
      await update.mutateAsync({
        runId: run.id,
        judgement: asking,
        judgementNote: note.trim() || null,
      });
      notifySuccess(translateNow('Run {code} judged.', { code: run.code }));
      setAsking(null);
    } catch (err) {
      notifyError(err, 'Could not save the judgement');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="text-sm font-semibold">{t('Judge this run')}</span>
      {run.suggestedJudgement && (
        <span className="text-sm text-muted-foreground">
          {t('Suggested: {judgement}', {
            judgement: JUDGEMENT_LABELS[run.suggestedJudgement],
          })}
        </span>
      )}
      <Button type="button" variant="outline" onClick={onEditCase}>
        <Pencil />
        {t('Change the result of this case')}
      </Button>
      <div
        role="group"
        aria-label={t('Run judgement')}
        className="ml-auto flex flex-wrap items-center gap-2"
      >
        {JUDGEMENTS.map((j) => (
          <Button
            key={j}
            type="button"
            variant="outline"
            className="h-10 font-bold"
            style={{ color: JUDGEMENT_TONES[j].fg }}
            onClick={() => {
              setNote(run.judgementNote ?? '');
              setAsking(j);
            }}
          >
            {JUDGEMENT_LABELS[j]}
          </Button>
        ))}
      </div>
      <Button asChild variant="outline">
        <Link href={routes.runReport(projectId, run.id)}>
          <FileChartColumn />
          {t('Report')}
        </Link>
      </Button>
      <Dialog open={asking !== null} onOpenChange={(open) => !open && setAsking(null)}>
        <DialogContent className="sm:max-w-[480px]">
          <DialogHeader>
            <DialogTitle>
              {t('Judge {code} as {judgement}?', {
                code: run.code,
                judgement: asking ? JUDGEMENT_LABELS[asking] : '',
              })}
            </DialogTitle>
            <DialogDescription>
              {t('The judgement can be changed later with Edit.')}
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="judge-note">{t('Judgement note')}</Label>
            <Textarea
              id="judge-note"
              rows={3}
              maxLength={8000}
              value={note}
              onChange={(e) => setNote(e.currentTarget.value)}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setAsking(null)}>
              {t('Cancel')}
            </Button>
            <Button type="button" loading={update.isPending} onClick={() => void confirm()}>
              {t('Save judgement')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
