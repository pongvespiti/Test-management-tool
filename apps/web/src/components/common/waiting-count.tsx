'use client';

import { TriangleAlert } from 'lucide-react';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { ORANGE } from '@/lib/status';
import { cn } from '@/lib/utils';

/** Orange number beside a menu entry or a tab; a screen reader hears "4 waiting". None at 0. */
export function WaitingCount({
  count,
  icon = false,
  className,
}: {
  count: number | undefined;
  /** With a warning sign in front. */
  icon?: boolean;
  className?: string;
}) {
  const t = useT();
  if (!count) return null;
  return (
    <span
      style={{ background: ORANGE.bg, color: ORANGE.fg }}
      className={cn(
        'inline-flex h-5 min-w-5 flex-none items-center justify-center gap-1 rounded-full px-1.5 text-xs font-semibold tabular-nums',
        className,
      )}
    >
      {icon && <TriangleAlert aria-hidden className="size-3" />}
      <span aria-hidden>{formatNumber(count)}</span>
      <span className="sr-only">{t('{n} waiting|requests', { n: formatNumber(count) })}</span>
    </span>
  );
}
