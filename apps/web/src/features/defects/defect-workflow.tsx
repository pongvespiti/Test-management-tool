'use client';

import { type DefectDTO, type DefectStatus } from '@tmt/shared';
import { DEFECT_STATUS_LABELS } from '@/lib/labels';
import { useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useId, useState } from 'react';
import { DefectStatusBadge } from '@/components/common/badges';
import { BuildSelect } from '@/components/common/build-select';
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
import { useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useTransitionDefect } from '@/services/defects';
import { qk } from '@/services/keys';
import { notifyError, notifySuccess } from '@/lib/notify';
import { cn } from '@/lib/utils';
import {
  isForward,
  orderTransitions,
  transitionLabel,
  WORKFLOW_PATH,
  workflowIndex,
} from './defect-model';

/** `compact`: only the current step shows its name (the others keep it for screen readers and on hover). */
function WorkflowPath({ status, compact }: { status: DefectStatus; compact: boolean }) {
  const t = useT();
  const current = workflowIndex(status);
  return (
    <ol
      aria-label={t('Workflow')}
      className={cn(
        'm-0 flex list-none items-center gap-x-1 gap-y-1.5 p-0',
        compact ? 'min-w-0 flex-nowrap' : 'flex-wrap',
      )}
    >
      {WORKFLOW_PATH.map((s, i) => {
        const done = current >= 0 && i < current;
        const isCurrent = i === current;
        const label = isCurrent && status === 'reopened' ? 'Reopened' : DEFECT_STATUS_LABELS[s];
        const hideLabel = compact && !isCurrent;
        return (
          <li
            key={s}
            aria-current={isCurrent ? 'step' : undefined}
            title={compact ? label : undefined}
            // Compact: only the current step may give way (its long name is cut with "…").
            className={cn(
              'inline-flex items-center gap-1',
              compact && (isCurrent ? 'min-w-0 shrink' : 'shrink-0'),
            )}
          >
            <span
              aria-hidden
              className={cn(
                'inline-flex size-5 items-center justify-center rounded-full text-[11px] font-bold',
                done && 'bg-[#2f9e44] text-white',
                isCurrent && 'bg-primary text-white',
                !done && !isCurrent && 'border-2 border-[#adb5bd] bg-white text-[#5c6670]',
              )}
            >
              {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
            </span>
            <span
              className={cn(
                hideLabel && 'sr-only',
                'text-xs whitespace-nowrap',
                compact && isCurrent && 'min-w-0 truncate',
                isCurrent
                  ? 'font-bold text-[#1864ab]'
                  : done
                    ? 'font-medium text-[#237032]'
                    : 'font-medium text-muted-foreground',
              )}
            >
              {label}
              {done && <span className="sr-only"> {t('(done)')}</span>}
            </span>
            {i < WORKFLOW_PATH.length - 1 && (
              <span
                aria-hidden
                className={cn(
                  'mx-0.5 inline-block h-0.5 w-3 shrink-0',
                  done ? 'bg-[#2f9e44]' : 'bg-[#ced4da]',
                )}
              />
            )}
          </li>
        );
      })}
    </ol>
  );
}

/**
 * Current status, workflow path and the allowed transitions (each with an optional comment).
 * `hideStatus`: the caller already shows the status (the console pane's header).
 */
export function DefectWorkflow({
  defect,
  canEdit,
  hideStatus = false,
  compact = false,
}: {
  defect: DefectDTO;
  canEdit: boolean;
  hideStatus?: boolean;
  /** Narrow places (the console pane): the step line keeps one line. */
  compact?: boolean;
}) {
  const t = useT();
  const qc = useQueryClient();
  const id = useId();
  const transition = useTransitionDefect(defect.projectId);
  const [target, setTarget] = useState<DefectStatus | null>(null);
  const [comment, setComment] = useState('');
  const [fixBuild, setFixBuild] = useState<number | null>(null);
  const from = defect.status;
  // Ready for Verification needs the build with the fix: asked here when the defect has none yet.
  const needsBuild = target === 'ready_for_verification' && defect.fixedInBuild === null;

  const confirm = async () => {
    if (!target || (needsBuild && fixBuild === null)) return;
    try {
      const updated = await transition.mutateAsync({
        defectId: defect.id,
        to: target,
        comment: comment.trim() || null,
        ...(needsBuild ? { fixedInBuildId: fixBuild } : {}),
      });
      notifySuccess(`${updated.key} is now ${DEFECT_STATUS_LABELS[updated.status]}.`);
      setTarget(null);
    } catch (err) {
      notifyError(err, 'Could not change the status');
      // Someone else moved it (409 DEFECT_CHANGED / 422 INVALID_TRANSITION): show the current state.
      if (err instanceof ApiError && (err.status === 409 || err.status === 422)) {
        setTarget(null);
        void qc.invalidateQueries({ queryKey: qk.defect(defect.projectId, defect.id) });
      }
    }
  };

  const ordered = orderTransitions(from, defect.allowedTransitions);

  return (
    <div className="flex flex-col gap-3">
      {!hideStatus && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{t('Status')}</span>
          <DefectStatusBadge status={from} />
        </div>
      )}
      {from === 'rejected' ? (
        <p className="text-xs text-muted-foreground">
          {t('Rejected — not a defect or will not be fixed.')}
        </p>
      ) : (
        <WorkflowPath status={from} compact={compact} />
      )}
      {canEdit && ordered.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {ordered.map((to, i) => {
            const forward = isForward(from, to);
            return (
              <Button
                key={to}
                size="sm"
                variant={i === 0 && forward ? 'default' : forward ? 'secondary' : 'outline'}
                className={cn(
                  forward && i > 0 && 'bg-accent text-accent-foreground hover:bg-accent/80',
                  to === 'rejected' && 'text-destructive hover:text-destructive',
                )}
                onClick={() => {
                  setComment('');
                  setFixBuild(null);
                  setTarget(to);
                }}
              >
                {t(transitionLabel(from, to))}
              </Button>
            );
          })}
        </div>
      )}

      <Dialog open={target !== null} onOpenChange={(o) => !o && setTarget(null)}>
        <DialogContent className="sm:max-w-[440px]">
          <DialogHeader>
            <DialogTitle>
              {target
                ? `${t(transitionLabel(from, target))} — ${defect.key} → ${DEFECT_STATUS_LABELS[target]}`
                : t('Change status')}
            </DialogTitle>
          </DialogHeader>
          {needsBuild && (
            <div className="grid gap-2">
              <Label htmlFor={`${id}-build`}>{t('Build with the fix')}</Label>
              <BuildSelect
                id={`${id}-build`}
                projectId={defect.projectId}
                releaseId={defect.release?.id ?? null}
                value={fixBuild}
                onChange={setFixBuild}
                placeholder={t('Choose a build')}
              />
              <p className="text-xs text-muted-foreground">
                {t('Testers retest the failed cases on this build.')}
              </p>
            </div>
          )}
          <div className="grid gap-2">
            <Label htmlFor={`${id}-comment`}>{t('Comment (optional)')}</Label>
            <Textarea
              id={`${id}-comment`}
              rows={3}
              maxLength={5000}
              autoFocus
              aria-describedby={`${id}-hint`}
              value={comment}
              onChange={(e) => setComment(e.currentTarget.value)}
            />
            <p id={`${id}-hint`} className="text-xs text-muted-foreground">
              {t("Added to the defect's comments, e.g. the fix version or why it is rejected.")}
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTarget(null)}>
              {t('Cancel')}
            </Button>
            <Button
              variant={target === 'rejected' ? 'destructive' : 'default'}
              loading={transition.isPending}
              disabled={needsBuild && fixBuild === null}
              onClick={() => void confirm()}
            >
              {target ? t(transitionLabel(from, target)) : t('Confirm')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
