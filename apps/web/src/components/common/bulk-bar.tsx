'use client';

import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** A button of a `BulkBar` (outlined on the dark bar). */
export function BulkBarButton({ className, ...props }: React.ComponentProps<typeof Button>) {
  return (
    <Button
      size="sm"
      variant="outline"
      className={cn(
        'border-white/25 bg-transparent text-white hover:bg-white/10 hover:text-white',
        className,
      )}
      {...props}
    />
  );
}

/**
 * The dark bar over a list when rows are ticked (boards 4B, 4E): "N selected", the actions of
 * the list as `BulkBarButton`s, and Clear at the right.
 */
export function BulkBar({
  count,
  onClear,
  children,
}: {
  count: number;
  onClear: () => void;
  children: ReactNode;
}) {
  const t = useT();
  return (
    <div
      role="region"
      aria-label={t('Selected rows')}
      className="flex flex-wrap items-center gap-2 bg-[#1b1f2a] px-4 py-2.5 text-sm text-white"
    >
      <b className="mr-1 font-semibold">{t('{count} selected', { count })}</b>
      {children}
      <span className="flex-1" />
      <BulkBarButton className="border-transparent" onClick={onClear}>
        {t('Clear')}
      </BulkBarButton>
    </div>
  );
}
