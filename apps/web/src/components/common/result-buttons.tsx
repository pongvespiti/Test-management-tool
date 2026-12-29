'use client';

import {
  EXECUTED_STATUSES,
  RESULT_SHORTCUTS,
  type ExecutedStatus,
  type ResultStatus,
} from '@tmt/shared';
import { RESULT_LABELS } from '@/lib/labels';
import { useT } from '@/lib/i18n';
import { RESULT_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';

/**
 * Controlled result picker: OK / NG / OK w/ cond. / Blocked / N/T / N/A with keyboard hints.
 * The page owns the keyboard handler (see `resultFromCode`); this only renders the buttons.
 */
export function ResultButtons({
  value,
  onChange,
  disabled,
  compact = false,
  statuses = EXECUTED_STATUSES,
  suggested = null,
  fill = false,
  required = false,
  variant,
}: {
  value: ResultStatus | null;
  onChange: (status: ExecutedStatus) => void;
  disabled?: boolean;
  /** Smaller buttons for table rows. */
  compact?: boolean;
  statuses?: readonly ExecutedStatus[];
  /** Result to point out (the one the steps suggest); the tester still presses it. */
  suggested?: ExecutedStatus | null;
  /** One row of equal-width buttons (the Result tab) instead of buttons that wrap. */
  fill?: boolean;
  /** A result is asked for: every button is outlined until one is chosen. */
  required?: boolean;
  /** `bar`: the buttons of the run page bar, each with its key beside the name. */
  variant?: 'bar';
}) {
  const t = useT();
  return (
    <div
      role="group"
      aria-label={t('Result')}
      className={cn(fill ? 'grid grid-cols-6 gap-1.5' : 'flex flex-wrap gap-2')}
      data-variant={variant}
    >
      {statuses.map((s) => {
        const tone = RESULT_TONES[s];
        const selected = value === s;
        return (
          <button
            key={s}
            type="button"
            aria-pressed={selected}
            disabled={disabled}
            onClick={() => onChange(s)}
            title={`${t(RESULT_LABELS[s])} (${RESULT_SHORTCUTS[s]})`}
            data-suggested={suggested === s ? 'true' : undefined}
            className={cn(
              required && 'ring-2 ring-warning ring-offset-1',
              suggested === s && 'ring-2 ring-primary ring-offset-2',
              'inline-flex items-center justify-center gap-2 rounded-lg border font-bold transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-55',
              compact ? 'h-8 min-w-16 px-2 text-[13px]' : 'h-11 min-w-24 px-3 text-sm',
              fill && 'min-w-0 gap-1 px-0.5 text-xs whitespace-nowrap',
              variant === 'bar' && 'h-10 min-w-0 gap-1.5 px-2.5 text-[13px] whitespace-nowrap',
            )}
            style={{
              background: selected ? tone.solid : tone.bg,
              color: selected ? '#FFFFFF' : tone.fg,
              borderColor: selected ? tone.solid : 'transparent',
            }}
          >
            {!compact && (fill || variant === 'bar') && (
              <span
                aria-hidden
                className={cn('size-2 shrink-0 rounded-full', selected && 'bg-primary-foreground')}
                style={selected ? undefined : { background: tone.solid }}
              />
            )}
            {!compact && !fill && !variant && (
              <span
                aria-hidden
                className="inline-flex size-[18px] items-center justify-center rounded font-mono text-[11px] font-semibold"
                style={{
                  background: selected ? 'rgba(255,255,255,0.22)' : '#FFFFFF',
                  color: selected ? '#FFFFFF' : tone.fg,
                }}
              >
                {RESULT_SHORTCUTS[s]}
              </span>
            )}
            {RESULT_LABELS[s]}
            {variant === 'bar' && (
              <kbd
                aria-hidden
                className="rounded border border-current/30 px-1 font-mono text-[10px] font-semibold opacity-80"
              >
                {RESULT_SHORTCUTS[s]}
              </kbd>
            )}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Maps a pressed key to a result status, or null. Read from the physical key (`event.code`), so it
 * works whatever the keyboard layout types (a Thai layout types Thai letters).
 */
export function resultFromCode(code: string): ExecutedStatus | null {
  for (const s of EXECUTED_STATUSES) if (`Key${RESULT_SHORTCUTS[s]}` === code) return s;
  return null;
}
