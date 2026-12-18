'use client';

import type { ResultStatus } from '@tmt/shared';
import { Kbd } from '@/components/ui/kbd';
import { RESULT_LABELS } from '@/lib/labels';
import { cn } from '@/lib/utils';
import { STEP_STATUSES, type StepStatus } from './step-flow';
import { STEP_TONES } from './step-tones';

const KEY_OF: Record<StepStatus, string> = { ok: '1', ng: '2', blocked: '3' };

/** OK 1 / NG 2 / Blocked 3 of one step. `muted` = a step that is not the current one yet. */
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
  return (
    <div
      role="group"
      aria-label={`Result of step ${stepNumber}`}
      className={cn(
        'inline-flex flex-nowrap gap-0.5 rounded-lg border bg-card p-0.5',
        muted && 'opacity-60 hover:opacity-100 focus-within:opacity-100',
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
            onClick={() => onPick(s)}
            className={cn(
              'inline-flex h-8 items-center gap-1 whitespace-nowrap rounded-md border border-transparent px-1.5 text-[13px] font-semibold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none',
              selected ? `${tone.tint} ${tone.text} border-current` : `${tone.text} hover:bg-muted`,
            )}
          >
            <Icon aria-hidden className="size-3.5" />
            {RESULT_LABELS[s]}
            <Kbd aria-hidden className="h-4 min-w-4 text-[11px]">
              {KEY_OF[s]}
            </Kbd>
          </button>
        );
      })}
    </div>
  );
}
