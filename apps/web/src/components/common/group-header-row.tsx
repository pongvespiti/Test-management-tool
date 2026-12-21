'use client';

import type { ReactNode } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { Badge } from '@/components/ui/badge';
import { TableCell, TableRow } from '@/components/ui/table';
import { useT } from '@/lib/i18n';

/**
 * Header row of a group in a list table (boards 4A, 4C, 4D): chevron, name, count; a click on the
 * row folds the group. `aside` is a muted text in a last cell at the right (dates of a release).
 * `columns` is the number of columns of the table.
 */
export function GroupHeaderRow({
  name,
  count,
  open,
  onToggle,
  columns,
  aside,
}: {
  name: string;
  count: number;
  open: boolean;
  onToggle: () => void;
  columns: number;
  aside?: ReactNode;
}) {
  const t = useT();
  // The aside spans the last two columns, so its nowrap text does not widen a narrow last column
  // (the "⋯" column) and push the table past its box.
  const asideSpan = aside === undefined ? 0 : Math.min(2, columns - 1);
  return (
    <TableRow className="cursor-pointer bg-muted/60 hover:bg-muted" onClick={onToggle}>
      <TableCell colSpan={columns - asideSpan} className="py-2.5 pl-3">
        <div className="flex items-center gap-2">
          <ExpandToggle
            open={open}
            label={t(open ? 'Collapse {name}' : 'Expand {name}', { name })}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          />
          <span className="font-semibold">{name}</span>
          <Badge variant="outline" className="rounded-full bg-background px-2">
            {count}
          </Badge>
        </div>
      </TableCell>
      {aside !== undefined && (
        <TableCell
          colSpan={asideSpan}
          className="py-2.5 pr-5 text-right text-xs whitespace-nowrap text-muted-foreground"
        >
          {aside}
        </TableCell>
      )}
    </TableRow>
  );
}
