'use client';

import {
  catalogSpecValue,
  type CatalogControlPath,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
  type CatalogSpecComparison,
} from '@tmt/shared';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { FunctionName } from '../function-name';
import { SpecValueText } from '../spec-value';
import {
  COMPARISON,
  COMPARISON_WIDTH,
  FUNCTION,
  FUNCTION_WIDTH,
  useCompareColumns,
} from './compare-functions-columns';
import { CompareFunctionsHeading } from './compare-functions-heading';
import type { ComparedColumn } from './compare-functions-model';
import { CompareWord } from './compare-word';

/** Column headings are names and IDs here, not the short capitals of a list. */
const HEAD =
  'h-auto border-b py-3.5 align-top [&:not([scope=row])]:text-sm [&:not([scope=row])]:tracking-normal [&:not([scope=row])]:text-foreground [&:not([scope=row])]:normal-case';
const CELL = 'border-b py-3.5';

/**
 * One row per function with the value of every unit or model and what the comparison says. The
 * headings, the function names and the comparison stay in place while the rest scrolls. The lines
 * belong to the cells: those of a row would stay behind when the headings stick.
 */
export function CompareFunctionsTable({
  label,
  columns,
  groups,
  comparison,
  path,
}: {
  label: string;
  columns: readonly ComparedColumn[];
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  comparison: CatalogSpecComparison;
  path: CatalogControlPath;
}) {
  const t = useT();
  const { attach, onFocus, pins, drawn, count, minWidth } = useCompareColumns(columns);
  return (
    <Table
      ref={attach}
      stickyHead
      aria-label={label}
      aria-colcount={count}
      onFocus={onFocus}
      className="table-fixed border-separate border-spacing-0"
      style={{ minWidth }}
    >
      <colgroup>
        <col style={{ width: FUNCTION_WIDTH }} />
        {drawn.map((d) => (
          <col key={d.id} style={{ width: d.width }} />
        ))}
        <col style={{ width: COMPARISON_WIDTH }} />
      </colgroup>
      <TableHeader>
        <TableRow className="bg-muted hover:bg-muted">
          <TableHead scope="col" {...pins.cell(FUNCTION, cn(HEAD, 'border-t pl-5'))}>
            {t('Function')}
          </TableHead>
          {drawn.map((d) =>
            d.column ? (
              <TableHead
                key={d.id}
                scope="col"
                aria-colindex={d.index}
                {...pins.cell(d.id, cn(HEAD, 'border-t border-l'))}
              >
                <CompareFunctionsHeading column={d.column} />
              </TableHead>
            ) : (
              <td key={d.id} aria-hidden className="border-y" />
            ),
          )}
          <TableHead
            scope="col"
            aria-colindex={count}
            {...pins.cell(COMPARISON, cn(HEAD, 'border-t border-l'))}
          >
            {t('Comparison')}
          </TableHead>
        </TableRow>
      </TableHeader>
      {groups.map((group) => (
        <TableBody key={group.groupName}>
          <TableRow className="bg-muted hover:bg-muted">
            <TableHead scope="rowgroup" colSpan={drawn.length + 2} className={cn(HEAD, 'py-2.5')}>
              {/* Stays in view while the table scrolls sideways. */}
              <span className="sticky left-5 ml-1 inline-block">{group.groupName}</span>
            </TableHead>
          </TableRow>
          {group.functions.map((fn) => (
            <TableRow key={fn.id} className="bg-card">
              <TableHead
                scope="row"
                {...pins.cell(FUNCTION, cn(CELL, 'pl-5 font-medium whitespace-normal'))}
              >
                <FunctionName fn={fn} />
              </TableHead>
              {drawn.map((d) =>
                d.column ? (
                  <TableCell
                    key={d.id}
                    aria-colindex={d.index}
                    {...pins.cell(d.id, cn(CELL, 'border-l'))}
                  >
                    <SpecValueText value={catalogSpecValue(d.column.specs, fn.id, path)} />
                  </TableCell>
                ) : (
                  <td key={d.id} aria-hidden className="border-b" />
                ),
              )}
              <TableCell aria-colindex={count} {...pins.cell(COMPARISON, cn(CELL, 'border-l'))}>
                <CompareWord word={comparison.states.get(fn.id)!} strong />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      ))}
    </Table>
  );
}
