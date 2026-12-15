'use client';

import { formatNumber } from '@/lib/format';
import { useT, type TextValues } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** One quick view: a ready-made filter of the list (e.g. "Open" defects). */
export interface QuickView {
  id: string;
  /** English text (translated here, with `labelValues` filled in). */
  label: string;
  labelValues?: TextValues;
  /** `warning` = an orange pill that asks for attention (e.g. stuck defects). */
  tone?: 'warning';
  /** Rows the view shows; left out while the counts load. */
  count?: number;
}

/**
 * Quick views in front of the filter bar (design: one filter pattern on every list, the pills
 * replace status tabs). Exactly one is active; `null` = none matches the filters in use, which
 * happens when the filter was changed in its menu.
 */
export function QuickViews({
  label,
  views,
  active,
  onSelect,
}: {
  /** Name of the group for screen readers, e.g. "Quick views". */
  label: string;
  views: readonly QuickView[];
  active: string | null;
  onSelect: (id: string) => void;
}) {
  const t = useT();
  return (
    <div role="group" aria-label={t(label)} className="flex flex-wrap items-center gap-1">
      {views.map((v) => {
        const on = v.id === active;
        return (
          <button
            key={v.id}
            type="button"
            aria-pressed={on}
            onClick={() => onSelect(v.id)}
            className={cn(
              'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 text-[13px] whitespace-nowrap outline-none focus-visible:ring-2 focus-visible:ring-ring',
              on
                ? 'border-transparent bg-accent font-semibold text-accent-foreground'
                : 'border-input bg-background hover:bg-muted',
              !on && v.tone === 'warning' && 'border-warning/40 font-medium text-warning',
            )}
          >
            {t(v.label, v.labelValues)}
            {v.count !== undefined && (
              <span
                className={cn(
                  'text-xs tabular-nums',
                  on
                    ? 'text-accent-foreground'
                    : v.tone === 'warning'
                      ? 'text-warning'
                      : 'text-muted-foreground',
                )}
              >
                {formatNumber(v.count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
