'use client';

import type { CaseSort, FieldDef } from '@tmt/shared';
import type { ReactNode } from 'react';
import { ColumnResizer, type ColumnResize } from '@/components/common/column-resizer';
import type { PinnedCells } from '@/components/common/pinned-cells';
import { SortableHead, type ColumnSort } from '@/components/common/sortable-head';
import { TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { fieldColumnId } from './case-columns';
import { CELL, SELECT_CELL } from './case-table-cells';

/** Column titles that sort the list, with the width they ask for below `lg`. */
const SORTED: Readonly<Record<string, { sort: CaseSort; name: string; className: string }>> = {
  id: { sort: 'id', name: 'ID', className: 'w-[84px]' },
  title: { sort: 'title', name: 'Title', className: 'min-w-[116px]' },
  owner: { sort: 'owner', name: 'Owner', className: 'w-[124px]' },
  updated: { sort: 'updated', name: 'Updated', className: 'w-[88px]' },
};

interface CaseTableHeadProps {
  columnIds: readonly string[];
  fields: readonly FieldDef[];
  pins: PinnedCells;
  /** The tick box of the header, when there is a selection. */
  select: ReactNode;
  sort: ColumnSort<CaseSort> | null;
  onSort?: (next: ColumnSort<CaseSort>) => void;
  /** The handle of a column; `null` when its width cannot be changed. */
  resize: (id: string) => ColumnResize | null;
  /** The last cell takes the room the columns leave. */
  filler: boolean;
}

/** The header of the case list: sort buttons, and the handles that change the column widths. */
export function CaseTableHead({
  columnIds,
  fields,
  pins,
  select,
  sort,
  onSort,
  resize,
  filler,
}: CaseTableHeadProps) {
  const t = useT();

  const head = (id: string) => {
    const handle = resize(id);
    const props = (className?: string) =>
      pins.cell(id, cn(CELL, handle && 'relative overflow-hidden', className));
    const resizer = (name: string) => handle && <ColumnResizer name={name} resize={handle} />;

    const sorted = SORTED[id];
    if (sorted && onSort)
      return (
        <SortableHead
          key={id}
          id={sorted.sort}
          name={sorted.name}
          sort={sort}
          onSort={onSort}
          resizer={resizer(t(sorted.name))}
          {...props(sorted.className)}
        >
          {t(sorted.name)}
        </SortableHead>
      );

    const field = fields.find((f) => fieldColumnId(f.key) === id);
    if (field)
      return (
        <TableHead
          key={id}
          aria-label={handle ? field.label : undefined}
          title={handle ? field.label : undefined}
          {...props('max-w-[220px] [overflow-wrap:anywhere] whitespace-normal')}
        >
          {/* The floor of a narrow column: cells alone do not hold a minimum width. */}
          <span className={handle ? 'line-clamp-2' : 'block min-w-[72px]'}>{field.label}</span>
          {resizer(field.label)}
        </TableHead>
      );

    if (id === 'priority')
      return (
        <TableHead
          key={id}
          title={t('Priority')}
          aria-label={handle ? t('Priority') : undefined}
          {...props('w-9 px-0 text-center')}
        >
          <span aria-hidden="true">{t('Pri.')}</span>
          <span className="sr-only">{t('Priority')}</span>
          {resizer(t('Priority'))}
        </TableHead>
      );

    const name = sorted?.name ?? (id === 'type' ? 'Type' : 'Status');
    return (
      <TableHead
        key={id}
        aria-label={handle ? t(name) : undefined}
        {...props(cn('text-ellipsis', sorted?.className))}
      >
        {t(name)}
        {resizer(t(name))}
      </TableHead>
    );
  };

  return (
    <TableHeader>
      <TableRow className="group/head bg-muted hover:bg-muted">
        {select && <TableHead {...pins.cell('select', SELECT_CELL)}>{select}</TableHead>}
        {columnIds.map(head)}
        {filler && <td aria-hidden="true" className="p-0" />}
      </TableRow>
    </TableHeader>
  );
}
