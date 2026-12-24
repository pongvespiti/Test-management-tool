'use client';

import type { RunCaseDTO, RunDTO } from '@tmt/shared';
import { Bug, X } from 'lucide-react';
import { useState } from 'react';
import { Spinner } from '@/components/common/error-alert';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { useFormClose } from '@/hooks/use-close-guard';
import { translateNow, useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useIntegrationsStatus } from '@/services/integrations';
import { usePlan } from '@/services/plans';
import { DefectForm } from '../defects/defect-form';
import { KeepEvidencePrompt } from './keep-evidence-prompt';
import { useDefectEvidence } from './use-defect-evidence';
import type { DefectPrefill } from '../defects/defect-model';

/** Dialog classes: wide on desktop, full screen on phones. */
export const WIDE_DIALOG =
  'max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-full max-sm:rounded-none sm:max-w-[780px]';

/**
 * The Log defect dialog: as wide as the screen allows (up to 1140 px), no padding of its own so the
 * header and footer can be fixed while the middle scrolls.
 */
const SPLIT_DIALOG =
  'flex flex-col gap-0 overflow-hidden p-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-full max-sm:rounded-none sm:max-w-[min(1140px,calc(100%-2rem))]';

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
  // Mounted only while open, so every opening starts with fresh ticks and no uploads.
  return start && <OpenDialog rc={rc} run={run} start={start} onClose={onClose} />;
}

function OpenDialog({
  rc,
  run,
  start,
  onClose,
}: {
  rc: RunCaseDTO;
  run: RunDTO;
  start: NewDefectStart;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const integrations = useIntegrationsStatus(projectId);
  const jiraEnabled = Boolean(integrations.data?.jira?.enabled);
  // The release comes from the plan; wait for it so the form starts with it selected.
  const plan = usePlan(projectId, run.planId);
  const step = start.stepIndex;
  const evidence = useDefectEvidence(rc, step);
  /** The question about the added files; `typed`: it must also say that text would be lost. */
  const [asking, setAsking] = useState<{ typed: boolean } | null>(null);
  const form = useFormClose(onClose);
  /**
   * Files added in this dialog are already saved as evidence of the step, so every way out but
   * saving asks what to do with them: one question, also about the typed text.
   */
  const held =
    step !== null && evidence.addedCount > 0
      ? {
          ask: (typed: boolean) => setAsking({ typed }),
          leaveMessage: (typed: boolean) => {
            const stay = translateNow('The files you added stay as evidence of Step {n}.', {
              n: step + 1,
            });
            return typed
              ? `${translateNow('What you typed is not saved and will be lost.')} ${stay}`
              : stay;
          },
        }
      : undefined;
  return (
    <Dialog open onOpenChange={(o) => !o && form.requestClose()}>
      <DialogContent className={SPLIT_DIALOG} onInteractOutside={(e) => e.preventDefault()}>
        <DialogHeader className="shrink-0 border-b px-6 pt-6 pb-4 pr-12">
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
        {plan.isPending ? (
          <div className="p-6">
            <Spinner />
          </div>
        ) : (
          <DefectForm
            projectId={projectId}
            defect={null}
            prefill={{ ...start.prefill, releaseId: plan.data?.release?.id ?? null }}
            runCaseId={rc.id}
            linkLabel={t('{case} in run {run}', { case: rc.displayId, run: run.code })}
            fromStep={step === null ? undefined : { index: step, rc: { ...rc }, runCode: run.code }}
            evidence={step === null ? undefined : evidence}
            showExternalKey={!jiraEnabled}
            layout="split"
            closeRef={form.closeRef}
            held={held}
            onDone={onClose}
          />
        )}
        {step !== null && (
          <KeepEvidencePrompt
            open={asking !== null}
            typed={asking?.typed ?? false}
            count={evidence.addedCount}
            step={step + 1}
            onStay={() => setAsking(null)}
            onKeep={onClose}
            onRemove={() => evidence.removeUploaded().finally(onClose)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
