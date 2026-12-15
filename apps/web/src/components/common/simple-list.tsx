'use client';

import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/**
 * The simple list of the small pages (board 4G): group headers with a count, and rows with a
 * title, a second line, muted facts at the right and a "⋯" menu. A row opens with a click,
 * Enter or Space.
 */
export function SimpleListGroup({
  name,
  count,
  children,
}: {
  name: string;
  count: number;
  children: ReactNode;
}) {
  return (
    <section aria-label={name}>
      <h2 className="flex items-center gap-2 border-t bg-muted/60 px-5 py-2 text-[13px] font-semibold">
        {name}
        <Badge variant="outline" className="rounded-full bg-background px-2">
          {count}
        </Badge>
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

export function SimpleListRow({
  title,
  subtitle,
  meta,
  menu,
  active = false,
  onOpen,
}: {
  title: string;
  subtitle?: ReactNode;
  /** Short muted facts at the right ("2 steps · 1 case · 9 hours ago"). */
  meta?: ReactNode;
  /** The row menu (`RowMenu`). */
  menu?: ReactNode;
  active?: boolean;
  onOpen: () => void;
}) {
  return (
    <li
      className={cn(
        'flex items-center gap-3 border-t pr-4',
        active ? 'bg-primary/[0.04]' : 'hover:bg-muted/40',
      )}
    >
      <button
        type="button"
        aria-label={title}
        aria-current={active || undefined}
        onClick={onOpen}
        className="min-w-0 flex-1 py-2.5 pl-5 text-left outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      >
        <span className="block truncate text-sm font-medium">{title}</span>
        {subtitle && (
          <span className="block truncate text-xs text-muted-foreground">{subtitle}</span>
        )}
      </button>
      {meta && <span className="text-xs whitespace-nowrap text-muted-foreground">{meta}</span>}
      <span className="w-8">{menu}</span>
    </li>
  );
}

/** Rows without a group header. */
export function SimpleList({ label, children }: { label: string; children: ReactNode }) {
  return <ul aria-label={label}>{children}</ul>;
}
