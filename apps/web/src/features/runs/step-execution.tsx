'use client';

import type { RunStepDTO, StepResultDTO } from '@tmt/shared';
import { ResultBadge } from '@/components/common/badges';
import { MultilineText } from '@/components/common/multiline-text';
import { ResultButtons } from '@/components/common/result-buttons';
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { FieldLabel } from './run-ui';

/** Per-step results of a step-by-step case (compact buttons + actual text per step). */
export function StepExecution({
  steps,
  results,
  editable,
  onChange,
}: {
  steps: RunStepDTO[];
  results: StepResultDTO[];
  editable: boolean;
  onChange: (index: number, patch: Partial<StepResultDTO>) => void;
}) {
  const t = useT();
  return (
    <ol className="m-0 flex list-none flex-col gap-2 p-0">
      {steps.map((s, i) => {
        const r = results[i] ?? { status: 'untested' as const, actual: '' };
        return (
          <li
            key={i}
            aria-label={t('Step {number}', { number: i + 1 })}
            className="rounded-[10px] border border-[#e3e6ea] bg-white px-3 py-2.5"
          >
            <div className="mb-1.5 flex items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2">
                <span className="text-sm font-bold">
                  {t('Step')} {i + 1}
                </span>
                {s.sharedStepName && (
                  <span
                    title={t('From a shared step')}
                    className="min-w-0 truncate rounded-sm bg-secondary px-1.5 py-0.5 text-xs font-medium text-[#495057]"
                  >
                    {s.sharedStepName}
                  </span>
                )}
              </div>
              {(!editable || r.status !== 'untested') && <ResultBadge status={r.status} />}
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(190px,1fr))] gap-x-4 gap-y-2">
              <div className="min-w-0">
                <FieldLabel as="div" className="mb-0.5">
                  {t('Action')}
                </FieldLabel>
                <MultilineText value={s.action} rich />
              </div>
              <div className="min-w-0">
                <FieldLabel as="div" className="mb-0.5">
                  {t('Expected')}
                </FieldLabel>
                <MultilineText value={s.expected} rich />
              </div>
            </div>
            {editable ? (
              <div className="mt-2 flex flex-col gap-1.5">
                <ResultButtons
                  compact
                  value={r.status === 'untested' ? null : r.status}
                  onChange={(st) => onChange(i, { status: r.status === st ? 'untested' : st })}
                />
                <Textarea
                  rows={1}
                  maxLength={10000}
                  aria-label={t('Actual result of step {number}', { number: i + 1 })}
                  placeholder={t('Actual result of this step (optional)')}
                  className="max-h-48 min-h-8 py-1 text-xs md:text-xs"
                  value={r.actual}
                  onChange={(e) => onChange(i, { actual: e.currentTarget.value })}
                />
              </div>
            ) : (
              r.actual && (
                <p className="mt-1.5 text-xs whitespace-multiline">
                  <span className="font-semibold">{t('Actual:')} </span>
                  {r.actual}
                </p>
              )
            )}
          </li>
        );
      })}
    </ol>
  );
}
