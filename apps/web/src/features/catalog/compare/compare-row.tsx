'use client';

import type { CatalogComparison } from '@tmt/shared';
import type { ReactNode } from 'react';
import type { PinnedCells } from '@/components/common/pinned-cells';
import { TableCell, TableHead, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { FunctionName } from '../function-name';
import { COMPARISON, FUNCTION, placeOfColumn, type DrawnColumn } from './compare-functions-columns';
import type { ComparedColumn } from './compare-functions-model';
import { CompareWord } from './compare-word';

/** The lines belong to the cells: those of a row would stay behind when the headings stick. */
export const COMPARE_CELL = 'border-b py-3.5';

/** What every row needs to know of the columns (`useCompareColumns`). */
export interface CompareLayout {
  drawn: readonly DrawnColumn[];
  pins: PinnedCells;
  /** Number of columns, also those that are not drawn. */
  count: number;
}

/** A function or a server feature: its name, a value of each unit or model, and the comparison. */
export function CompareRow({
  fn,
  layout: { drawn, pins, count },
  word,
  value,
}: {
  fn: { name: string; nameTh: string | null };
  layout: CompareLayout;
  word: CatalogComparison;
  /** `place`: of the column among all that are compared, from 0. */
  value: (column: ComparedColumn, place: number) => ReactNode;
}) {
  return (
    <TableRow className="bg-card">
      <TableHead
        scope="row"
        {...pins.cell(FUNCTION, cn(COMPARE_CELL, 'pl-5 font-medium whitespace-normal'))}
      >
        <FunctionName fn={fn} />
      </TableHead>
      {drawn.map((d) =>
        d.column ? (
          <TableCell
            key={d.id}
            aria-colindex={d.index}
            {...pins.cell(d.id, cn(COMPARE_CELL, 'border-l'))}
          >
            {value(d.column, placeOfColumn(d))}
          </TableCell>
        ) : (
          <td key={d.id} aria-hidden className="border-b" />
        ),
      )}
      <ComparisonCell pins={pins} count={count} word={word} />
    </TableRow>
  );
}

/** The last cell of a row: what the comparison says. */
export function ComparisonCell({
  pins,
  count,
  word,
}: Pick<CompareLayout, 'pins' | 'count'> & { word: CatalogComparison }) {
  return (
    <TableCell aria-colindex={count} {...pins.cell(COMPARISON, cn(COMPARE_CELL, 'border-l'))}>
      <CompareWord word={word} strong />
    </TableCell>
  );
}
