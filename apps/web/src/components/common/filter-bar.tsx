'use client';

import { ListFilter } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { ClearButton } from './clear-button';

/** One filter of a list: the picker shown in the Filters panel and the text of its chip. */
export interface FilterDef {
  id: string;
  /** Name of the filter (English; translated here), e.g. "Plan". */
  label: string;
  /** What the chip shows after the name; `null` when the filter is not set. */
  chip: string | null;
  onRemove: () => void;
  /**
   * The picker. It sits in the Filters panel, so it needs no label of its own. Leave it out when
   * another filter's picker already sets this one (a chip of its own, no picker).
   */
  control?: ReactNode;
  /** Takes the whole row of the panel (e.g. a date range). */
  wide?: boolean;
}

/**
 * Compact filter bar of a list: the search box, a "Filters" button that opens one panel with every
 * filter, "View options", and under them a chip for each filter in use (the rest as "+N").
 * The search box stays outside the filters, so it is not counted or shown as a chip.
 */
export function FilterBar({
  search,
  filters,
  onClear,
  count,
  actions,
  viewOptions,
  maxChips = 3,
}: {
  search: ReactNode;
  filters: readonly FilterDef[];
  onClear: () => void;
  /** Result count shown at the right of the chip row. */
  count?: ReactNode;
  /** Small controls of the list (e.g. Expand all) shown before the count. */
  actions?: ReactNode;
  viewOptions?: ReactNode;
  /** Chips shown before the rest folds into "+N". */
  maxChips?: number;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const active = filters.filter((f) => f.chip !== null);
  const shown = active.slice(0, maxChips);
  const folded = active.length - shown.length;

  return (
    <div className="flex flex-col gap-2.5 p-4 pb-3">
      <div className="flex flex-wrap items-center gap-2.5">
        {search}
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button variant="outline" className={cn(open && 'border-primary bg-accent/40')}>
              <ListFilter />
              {t('Filters')}
              {active.length > 0 && (
                <Badge
                  className="rounded-full px-1.5"
                  aria-label={t('{n} in use', { n: active.length })}
                >
                  {active.length}
                </Badge>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(40rem,calc(100vw-2rem))] p-4">
            <p className="mb-3 text-sm font-semibold">
              {active.length > 0 ? t('Filters in use: {n}', { n: active.length }) : t('Filters')}
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              {filters
                .filter((f) => f.control !== undefined)
                .map((f) => (
                  <div key={f.id} className={cn('flex flex-col gap-1', f.wide && 'sm:col-span-2')}>
                    <span className="text-xs text-muted-foreground">{t(f.label)}</span>
                    {f.control}
                  </div>
                ))}
            </div>
          </PopoverContent>
        </Popover>
        <span className="flex-1" />
        {viewOptions}
      </div>

      <div className="flex min-h-7 flex-wrap items-center gap-2">
        {shown.map((f) => (
          <span
            key={f.id}
            className="inline-flex h-7 items-center gap-1 rounded-full bg-accent pr-1 pl-1 text-[13px] text-accent-foreground"
          >
            <button
              type="button"
              className="rounded-full px-2 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring"
              aria-label={t('Change filter {name}', { name: t(f.label) })}
              onClick={() => setOpen(true)}
            >
              {t(f.label)} <b className="font-semibold">{f.chip}</b>
            </button>
            <ClearButton
              label={t('Remove filter {name}', { name: t(f.label) })}
              className="size-5 text-accent-foreground/70"
              onClick={f.onRemove}
            />
          </span>
        ))}
        {folded > 0 && (
          <button
            type="button"
            className="inline-flex h-7 items-center rounded-full border border-dashed bg-muted px-2.5 text-[13px] text-muted-foreground hover:text-foreground"
            aria-label={t('{n} more filters in use', { n: folded })}
            onClick={() => setOpen(true)}
          >
            +{folded}
          </button>
        )}
        {active.length > 0 && (
          <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={onClear}>
            {t('Clear filters')}
          </Button>
        )}
        <span className="flex-1" />
        {actions}
        {count !== undefined && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            {count}
          </p>
        )}
      </div>
    </div>
  );
}
