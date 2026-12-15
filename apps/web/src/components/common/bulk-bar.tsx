'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** A button of a `BulkBar` (outlined, blue text on the light-blue bar). */
export function BulkBarButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      size="sm"
      variant="outline"
      className={cn(
        'h-7 border-[#b9c8f5] bg-card text-accent-foreground hover:bg-card/70 hover:text-accent-foreground',
        className,
      )}
      {...props}
    />
  );
}

/**
 * The light-blue bar over a list when rows are ticked (boards 4B, 4E, variant A): it takes the
 * place of a "Select all" row, so it has the same tick box (all / some / none), "N selected", the
 * actions of the list as `BulkBarButton`s, and Clear at the right.
 */
export function BulkBar({
  count,
  total,
  onSelectAll,
  onClear,
  children,
}: {
  count: number;
  /** Rows the tick box can select. */
  total: number;
  /** The bar's tick box: on selects every row, off clears. */
  onSelectAll: (on: boolean) => void;
  onClear: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div
      role="region"
      aria-label={t('Selected rows')}
      className="flex min-h-11 flex-wrap items-center gap-2.5 border-y border-[#c5d2f6] bg-accent px-4 py-1.5 text-sm text-accent-foreground"
    >
      <Checkbox
        aria-label={t('Select all')}
        checked={count > 0 && count >= total ? true : count > 0 ? 'indeterminate' : false}
        onCheckedChange={(on) => onSelectAll(on === true)}
      />
      <b className="font-semibold">{t('{count} selected', { count })}</b>
      {children}
      <span className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        className="h-7 font-semibold hover:bg-card/60 hover:text-accent-foreground"
        onClick={onClear}
      >
        {t('Clear')}
      </Button>
    </div>
  );
}
