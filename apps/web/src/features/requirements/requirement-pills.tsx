'use client';

import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface TogglePill {
  id: string;
  /** English text (translated here). */
  label: string;
  on: boolean;
  count?: number;
}

/**
 * Quick filters that can be pressed together (board 4B: "No cases yet", "Text changed"); each
 * pill is its own on/off switch, unlike `QuickViews` where exactly one is active.
 */
export function TogglePills({
  label,
  pills,
  onToggle,
}: {
  label: string;
  pills: readonly TogglePill[];
  onToggle: (id: string) => void;
}) {
  const t = useT();
  return (
    <div role="group" aria-label={t(label)} className="flex flex-wrap items-center gap-1">
      {pills.map((p) => (
        <button
          key={p.id}
          type="button"
          aria-pressed={p.on}
          onClick={() => onToggle(p.id)}
          className={cn(
            'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring',
            p.on
              ? 'border-transparent bg-foreground font-semibold text-background'
              : 'border-input bg-background hover:bg-muted',
          )}
        >
          {t(p.label)}
          {p.count !== undefined && (
            <span
              className={cn('text-xs tabular-nums', p.on ? 'opacity-80' : 'text-muted-foreground')}
            >
              {formatNumber(p.count)}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
