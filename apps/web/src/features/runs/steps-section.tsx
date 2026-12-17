'use client';

import type { RunCaseDTO, StepResultDTO } from '@tmt/shared';
import { useT } from '@/lib/i18n';
import { FieldLabel } from './run-ui';
import { StepExecution } from './step-execution';

/** The "Steps" block of a case: per-step results (buttons and notes when editable, else read-only). */
export function StepsSection({
  rc,
  results,
  editable,
  onChange,
}: {
  rc: Pick<RunCaseDTO, 'steps'>;
  results: StepResultDTO[];
  editable: boolean;
  onChange: (index: number, patch: Partial<StepResultDTO>) => void;
}) {
  const t = useT();
  const stepCount = rc.steps.length;
  if (stepCount === 0) return null;
  const stepsDone = results.filter((s) => s.status !== 'untested').length;
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <FieldLabel>{t('Steps')}</FieldLabel>
        {editable && (
          <span className="text-xs text-muted-foreground">
            {t('{stepsDone} of {stepCount} executed', { stepsDone, stepCount })}
          </span>
        )}
      </div>
      <StepExecution steps={rc.steps} results={results} editable={editable} onChange={onChange} />
    </div>
  );
}
