'use client';

import type { ResultStatus } from '@tmt/shared';
import { Kbd } from '@/components/ui/kbd';
import { RESULT_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { STEP_STATUSES, type StepStatus } from './step-flow';
import { useT } from '@/lib/i18n';
import { STEP_TONES } from './step-tones';

const KEY_OF: Record<StepStatus, string> = { ok: '1', ng: '2', blocked: '3' };

/** OK 1 / NG 2 / Blocked 3 of one step. `muted` = a step that is not the current one yet (dashed frame; text keeps full contrast). */
export function StepResultButtons({
  stepNumber,
  value,
  muted,
  onPick,
}: {
  stepNumber: number;
  value: ResultStatus;
  muted: boolean;
  onPick: (status: StepStatus) => void;
}) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t('Result of step {stepNumber}', { stepNumber })}
      className={cn(
        'inline-flex flex-nowrap gap-0.5 rounded-lg border bg-card p-0.5 max-md:grid max-md:w-full max-md:grid-cols-3',
        muted && 'border-dashed',
      )}
    >
      {STEP_STATUSES.map((s) => {
        const tone = STEP_TONES[s]!;
        const selected = value === s;
        const Icon = tone.icon;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={selected}
            title={RESULT_LABELS[s]}
            onClick={() => onPick(s)}
            className={cn(
              'inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md border border-transparent px-1.5 text-[13px] font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              selected ? `${tone.tint} ${tone.text} border-current` : `${tone.text} hover:bg-muted`,
              'max-md:h-12 max-md:justify-center max-md:text-sm',
            )}
          >
            <Icon aria-hidden className="size-3.5" />
            {/* Narrow case panel: icon and key only; the name stays for screen readers. */}
            <span className="sr-only max-md:not-sr-only max-md:whitespace-nowrap @[40rem]:not-sr-only @[40rem]:whitespace-nowrap">
              {RESULT_LABELS[s]}
            </span>
            <Kbd aria-hidden className="h-4 min-w-4 text-[11px] max-md:hidden">
              {KEY_OF[s]}
            </Kbd>
          </button>
        );
      })}
    </div>
  );
}
