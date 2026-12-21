'use client';

import type { DefectDTO } from '@tmt/shared';
import { X } from 'lucide-react';
import { useT } from '@/lib/i18n';
import { FieldLabel, TextBlock } from '../runs/run-ui';
import { hasFailingStep } from './failing-step';
import { FailingStepText } from './failing-step-text';

/**
 * "Steps to reproduce" of the defect page. A defect logged from an NG step shows its steps with
 * the failing one highlighted ("Failed here") and a "Failed at step N" chip; any other text is
 * shown as plain text, as before.
 */
export function DefectSteps({ defect }: { defect: Pick<DefectDTO, 'steps' | 'sourceStepIndex'> }) {
  const t = useT();
  if (!defect.steps || !hasFailingStep(defect.steps))
    return (
      <TextBlock label={t('Steps to reproduce')} value={defect.steps} empty={t('Not described')} />
    );
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel>{t('Steps to reproduce')}</FieldLabel>
        {defect.sourceStepIndex !== null && (
          <span className="inline-flex items-center gap-1 rounded-full bg-destructive/10 px-2 py-0.5 text-xs font-semibold text-destructive">
            <X aria-hidden className="size-3" />
            {t('Failed at step {n}', { n: defect.sourceStepIndex + 1 })}
          </span>
        )}
      </div>
      <div
        role="group"
        aria-label={t('Steps to reproduce')}
        className="rounded-lg border bg-muted/40 px-3 py-2"
      >
        <FailingStepText text={defect.steps} />
      </div>
    </div>
  );
}
