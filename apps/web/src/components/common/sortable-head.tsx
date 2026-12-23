'use client';

import type { SortDirection } from '@tmt/shared';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { TableHead } from '@/components/ui/table';
import { useLocale, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

export interface ColumnSort<K extends string = string> {
  by: K;
  dir: SortDirection;
}

/** The sort after a click on column `key`: ascending first, then descending, then back to ascending. */
export function nextSort<K extends string>(current: ColumnSort<K> | null, key: K): ColumnSort<K> {
  return current?.by === key && current.dir === 'asc'
    ? { by: key, dir: 'desc' }
    : { by: key, dir: 'asc' };
}

interface SortableHeadProps<K extends string> extends Omit<ComponentProps<typeof TableHead>, 'id'> {
  id: K;
  sort: ColumnSort<K> | null;
  onSort: (next: ColumnSort<K>) => void;
  children: ReactNode;
  /** Plain-text column name for the button label. */
  name: string;
  /** `ColumnResizer` of a table whose columns can be resized: beside the button, never inside it. */
  resizer?: ReactNode;
}

/** A table column title that sorts the table (`aria-sort` on the cell, button inside). */
export function SortableHead<K extends string>({
  id,
  sort,
  onSort,
  children,
  name,
  resizer,
  ...cell
}: SortableHeadProps<K>) {
  const t = useT();
  const { locale } = useLocale();
  const on = sort?.by === id;
  const word = t(name); // lower case only in English: Thai has no case, and OK / NG stay capitals
  const Icon = !on ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
  return (
    <TableHead
      // The handle has a name of its own, which must not become part of the column's.
      aria-label={resizer ? word : undefined}
      {...cell}
      aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}
    >
      <button
        type="button"
        onClick={() => onSort(nextSort(sort, id))}
        aria-label={t('Sort by {name}', { name: locale === 'th' ? word : word.toLowerCase() })}
        className={cn(
          'inline-flex items-center gap-1 [text-transform:inherit] outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
          on && 'text-foreground',
          resizer && 'max-w-full',
        )}
      >
        {resizer ? <span className="truncate">{children}</span> : children}
        <Icon className={cn('size-3', resizer && 'shrink-0')} aria-hidden />
      </button>
      {resizer}
    </TableHead>
  );
}
