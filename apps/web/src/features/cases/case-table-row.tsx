'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import type { CSSProperties, ReactNode } from 'react';
import { CaseStatusBadge } from '@/components/common/badges';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { MonoId } from '@/components/common/mono-id';
import type { PinnedCells } from '@/components/common/pinned-cells';
import { Checkbox } from '@/components/ui/checkbox';
import { TableCell, TableRow } from '@/components/ui/table';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { fieldColumnId } from './case-columns';
import { CaseFieldLines } from './case-field-lines';
import { CaseOwner, CaseTitle, CaseType, CELL, SELECT_CELL } from './case-table-cells';
import { NATURAL_ATTRIBUTE } from './use-natural-widths';

/** Columns before the title: with the fields under it, they reach over the line of the fields. */
const SPANNING: readonly string[] = ['id', 'priority'];

interface CaseTableRowProps {
  testCase: TestCaseDTO;
  columnIds: readonly string[];
  /** Custom fields the list shows, as columns or under the title. */
  fields: readonly FieldDef[];
  under: boolean;
  /** The type stands beside the tags (when it is not Normal). */
  typeChip: boolean;
  pins: PinnedCells;
  /** Where the lines of the fields stay beside a pinned title. */
  heldLines?: CSSProperties;
  showSection: boolean;
  /** The title without a line limit: the person set its width. */
  fullTitle: boolean;
  active: boolean;
  onOpen: () => void;
  selection?: { on: boolean; toggle: () => void };
  /** The last cell takes the room the columns leave. */
  filler: boolean;
}

/** One case: a row that opens it (click, Enter or Space), with its fields in a second row below. */
export function CaseTableRow({
  testCase: c,
  columnIds,
  fields,
  under,
  typeChip,
  pins,
  heldLines,
  showSection,
  fullTitle,
  active,
  onOpen,
  selection,
  filler,
}: CaseTableRowProps) {
  const t = useT();
  const state = active ? 'selected' : undefined;
  const rowSpan = under ? 2 : undefined;
  const top = under && 'align-top';

  // In a column made narrower than its ID or badge, those must not run over the next column.
  const clip = filler && 'overflow-hidden text-ellipsis';

  const cell = (id: string): ReactNode => {
    const props = (className?: string) =>
      pins.cell(id, cn(CELL, top, under && !SPANNING.includes(id) && 'pb-0', className));
    switch (id) {
      case 'id':
        return (
          <TableCell key={id} {...props(cn('[overflow-wrap:anywhere]', clip))} rowSpan={rowSpan}>
            <span {...{ [NATURAL_ATTRIBUTE]: 'id' }}>
              <MonoId className="leading-5">{c.displayId}</MonoId>
            </span>
            {c.code && (
              <p
                className="line-clamp-3 w-[76px] font-mono text-xs whitespace-normal text-muted-foreground lg:w-auto"
                title={c.code}
              >
                {c.code}
              </p>
            )}
          </TableCell>
        );
      case 'priority':
        return (
          <TableCell key={id} {...props('px-0 text-center')} rowSpan={rowSpan}>
            <CasePriorityLabel priority={c.priority} compact />
          </TableCell>
        );
      case 'title':
        return (
          <TableCell key={id} {...props('whitespace-normal')}>
            <CaseTitle
              testCase={c}
              showSection={showSection}
              withType={typeChip}
              wrapTags={under}
              lines={fullTitle ? null : under ? 2 : 3}
            />
          </TableCell>
        );
      case 'type':
        return (
          <TableCell key={id} {...props(cn(clip))}>
            <CaseType type={c.caseType} />
          </TableCell>
        );
      case 'owner':
        return (
          <TableCell key={id} {...props('max-w-[150px]')}>
            <CaseOwner owner={c.owner} />
          </TableCell>
        );
      case 'status':
        return (
          <TableCell key={id} {...props(cn(clip))}>
            <span className="inline-flex" {...{ [NATURAL_ATTRIBUTE]: 'status' }}>
              <CaseStatusBadge status={c.status} />
            </span>
          </TableCell>
        );
      case 'updated':
        return (
          <TableCell key={id} {...props(cn(clip))}>
            <span
              className={cn('text-sm text-muted-foreground', under && 'whitespace-nowrap')}
              title={formatDateTime(c.updatedAt)}
              {...{ [NATURAL_ATTRIBUTE]: 'updated' }}
            >
              {formatRelative(c.updatedAt)}
            </span>
          </TableCell>
        );
      default: {
        const value = c.custom[fields.find((f) => fieldColumnId(f.key) === id)?.key ?? ''];
        return (
          <TableCell
            key={id}
            {...props('max-w-[220px] [overflow-wrap:anywhere] whitespace-normal')}
          >
            <p className="line-clamp-3 text-sm whitespace-pre-line" title={value || undefined}>
              {value || '—'}
            </p>
          </TableCell>
        );
      }
    }
  };

  return (
    <>
      <TableRow
        data-state={state}
        aria-selected={active}
        aria-label={`${c.displayId} ${c.title}`}
        tabIndex={0}
        className={cn(
          'cursor-pointer bg-card focus-visible:bg-muted focus-visible:outline-none',
          // With a second line the two rows are one case: no line between, one highlight.
          under && 'border-b-0',
          // The open case keeps its colour on both rows.
          under && !active && '[&:has(+tr:hover)]:bg-sidebar',
        )}
        onClick={onOpen}
        onKeyDown={(e) => {
          if (e.target !== e.currentTarget) return;
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpen();
          }
        }}
      >
        {selection && (
          <TableCell
            {...pins.cell('select', cn(SELECT_CELL, top))}
            rowSpan={rowSpan}
            onClick={(e) => e.stopPropagation()}
          >
            <Checkbox
              className={under ? 'mt-0.5' : undefined}
              aria-label={t('Select {displayId}', { displayId: c.displayId })}
              checked={selection.on}
              onCheckedChange={selection.toggle}
            />
          </TableCell>
        )}
        {columnIds.map(cell)}
        {filler && <td aria-hidden="true" className="p-0" />}
      </TableRow>
      {under && (
        <TableRow
          data-state={state}
          className={cn(
            'cursor-pointer bg-card',
            !active && '[tr:focus-visible+&]:bg-muted [tr:hover+&]:bg-sidebar',
          )}
          onClick={onOpen}
        >
          <TableCell
            colSpan={columnIds.length - columnIds.indexOf('title') + (filler ? 1 : 0)}
            className={cn(CELL, 'pt-1 pr-4')}
          >
            <CaseFieldLines fields={fields} values={c.custom} held={heldLines} />
          </TableCell>
        </TableRow>
      )}
    </>
  );
}
