'use client';

import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import { Bug, X } from 'lucide-react';
import { Spinner } from '@/components/common/error-alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useIntegrationsStatus } from '@/services/integrations';
import { usePlan } from '@/services/plans';
import { DefectForm } from '../defects/defect-form';
import type { DefectPrefill } from '../defects/defect-model';

/** Dialog classes: wide on desktop, full screen on phones. */
export const WIDE_DIALOG =
  'max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-full max-sm:rounded-none sm:max-w-[780px]';

/** What the dialog starts from: the prefilled fields, and the NG step (0-based) when there is one. */
export interface NewDefectStart {
  prefill: DefectPrefill;
  stepIndex: number | null;
}

/**
 * The "New defect" dialog of a run case, linked to that case. Started from an NG step it also names
 * the step, and offers the case pictures and the step's files to copy into the defect.
 */
export function CreateDefectDialog({
  rc,
  run,
  start,
  onClose,
}: {
  rc: RunCaseDTO;
  run: RunDTO;
  start: NewDefectStart | null;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const integrations = useIntegrationsStatus(projectId);
  const jiraEnabled = Boolean(integrations.data?.jira?.enabled);
  // The release comes from the plan; wait for it so the form starts with it selected.
  const plan = usePlan(projectId, run.planId);
  const step = start?.stepIndex ?? null;
  return (
    <Dialog open={start !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className={WIDE_DIALOG} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          {step === null ? (
            <>
              <DialogTitle>
                {t('New defect from {displayId}', { displayId: rc.displayId })}
              </DialogTitle>
              <DialogDescription className="sr-only">
                {t('Filled from the run case. Every field can be edited.')}
              </DialogDescription>
            </>
          ) : (
            <>
              <DialogTitle className="flex items-center gap-2">
                <Bug aria-hidden className="size-5 text-destructive" />
                {t('New defect')}
              </DialogTitle>
              <DialogDescription className="flex flex-wrap items-center gap-1.5">
                {t('From')}
                <span className="font-mono font-semibold text-primary">{run.code}</span>›
                <span className="font-mono font-semibold text-primary">{rc.displayId}</span>›
                <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
                  <X aria-hidden className="size-3" />
                  {t('Step {n} (NG)', { n: step + 1 })}
                </span>
              </DialogDescription>
            </>
          )}
        </DialogHeader>
        {start &&
          (plan.isPending ? (
            <Spinner />
          ) : (
            <DefectForm
              projectId={projectId}
              defect={null}
              prefill={{ ...start.prefill, releaseId: plan.data?.release?.id ?? null }}
              runCaseId={rc.id}
              linkLabel={`${rc.displayId} in run ${run.code}`}
              fromStep={
                step === null ? undefined : { index: step, rc: { ...rc }, runCode: run.code }
              }
              showExternalKey={!jiraEnabled}
              onDone={onClose}
            />
          ))}
      </DialogContent>
    </Dialog>
  );
}
