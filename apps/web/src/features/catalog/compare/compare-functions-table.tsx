'use client';

import {
  catalogSpecValue,
  type CatalogControlPath,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
  type CatalogSpecComparison,
} from '@tmt/shared';
import type { ReactNode } from 'react';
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
import { CompareRow } from './compare-row';
import type { ComparedServer } from './compare-server-model';
import { CompareServerRows } from './compare-server-rows';

/** Column headings are names and IDs here, not the short capitals of a list. */
const HEAD =
  'h-auto border-b py-3.5 align-top [&:not([scope=row])]:text-sm [&:not([scope=row])]:tracking-normal [&:not([scope=row])]:text-foreground [&:not([scope=row])]:normal-case';
const GROUP = cn(HEAD, 'py-2.5');

/**
 * One row per function with the value of every unit or model and what the comparison says. The
 * headings, the function names and the comparison stay in place while the rest scrolls. The server
 * features are the last group.
 */
export function CompareFunctionsTable({
  label,
  columns,
  groups,
  comparison,
  path,
  server,
  all,
  noDifferences,
  onVersion,
}: {
  label: string;
  columns: readonly ComparedColumn[];
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  comparison: CatalogSpecComparison;
  path: CatalogControlPath;
  /** Null = no server feature is in use. */
  server: ComparedServer | null;
  /** Every server feature, not only the differences. */
  all: boolean;
  /** In place of the functions, over the server features. */
  noDifferences: ReactNode;
  onVersion: (versionId: number) => void;
}) {
  const t = useT();
  const { attach, onFocus, pins, drawn, count, minWidth } = useCompareColumns(columns);
  const layout = { drawn, pins, count };
  return (
    <Table
      ref={attach}
      stickyHead
      // `cqw` is the visible part of the table.
      containerClassName="@container"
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
            <TableHead scope="rowgroup" colSpan={drawn.length + 2} className={GROUP}>
              {/* Stays in view while the table scrolls sideways. */}
              <span className="sticky left-5 ml-1 inline-block">{group.groupName}</span>
            </TableHead>
          </TableRow>
          {group.functions.map((fn) => (
            <CompareRow
              key={fn.id}
              fn={fn}
              layout={layout}
              word={comparison.states.get(fn.id)!}
              value={(column) => (
                <SpecValueText value={catalogSpecValue(column.specs, fn.id, path)} />
              )}
            />
          ))}
        </TableBody>
      ))}
      {noDifferences && (
        <TableBody>
          <TableRow className="bg-card hover:bg-card">
            <TableCell colSpan={drawn.length + 2} className="p-0 whitespace-normal">
              <div className="sticky left-0 w-[100cqw] max-w-full">{noDifferences}</div>
            </TableCell>
          </TableRow>
        </TableBody>
      )}
      {server && (
        <CompareServerRows
          server={server}
          layout={layout}
          all={all}
          headClass={GROUP}
          onVersion={onVersion}
        />
      )}
    </Table>
  );
}
