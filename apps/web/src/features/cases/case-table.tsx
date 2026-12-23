'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import type { CaseSort } from '@tmt/shared';
import { Fragment, useCallback } from 'react';
import { SortableHead, type ColumnSort } from '@/components/common/sortable-head';
import { CaseStatusBadge, CaseTypeBadge } from '@/components/common/badges';
import { CasePriorityLabel } from '@/components/common/case-priority-label';
import { MonoId } from '@/components/common/mono-id';
import { usePinnedCells } from '@/components/common/pinned-cells';
import { UserAvatar } from '@/features/collab/user-avatar';
import { TagList } from '@/components/common/tag-list';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDateTime, formatRelative } from '@/lib/format';
import { useMediaQuery } from '@/hooks/use-media-query';
import { useLocale, useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { fieldColumnId } from './case-columns';
import { useFieldsFit } from './use-fields-fit';

export interface TableSelection {
  ids: ReadonlySet<number>;
  toggle: (id: number) => void;
  setAll: (ids: number[], on: boolean) => void;
}

interface CaseTableProps {
  cases: TestCaseDTO[];
  /** Custom fields the suite shows in the list. */
  fields: readonly FieldDef[];
  /** Ids of the shown columns, in order (`useCaseColumns`). */
  shown: readonly string[];
  /** Ids of the columns that stay in place while the table scrolls sideways. */
  pinned: readonly string[];
  showSection: boolean;
  activeId: number | null;
  onOpen: (testCase: TestCaseDTO) => void;
  /** Present when the user may run bulk actions. */
  selection?: TableSelection;
  /** Current column order (null = library order) and its change handler. */
  sort?: ColumnSort<CaseSort> | null;
  onSort?: (next: ColumnSort<CaseSort>) => void;
}

/** Tighter side padding than other tables: the list shares the page with the Sections panel. */
const CELL = 'px-2';
const SELECT_CELL = 'w-9 pl-3.5';

/** Case list of the library (one page). Rows open the detail panel (click, Enter or Space). */
export function CaseTable({
  cases,
  fields,
  shown,
  pinned,
  showSection,
  activeId,
  onOpen,
  selection,
  sort = null,
  onSort,
}: CaseTableProps) {
  const t = useT();
  const pageIds = cases.map((c) => c.id);
  const selectedOnPage = selection ? pageIds.filter((id) => selection.ids.has(id)).length : 0;

  const show = (id: string) => shown.includes(id);
  const shownFields = fields
    .map((f) => ({ ...f, id: fieldColumnId(f.key) }))
    .filter((f) => show(f.id));
  const { locale } = useLocale();
  // Field columns that would make the list scroll sideways show under the title instead.
  // A phone keeps its sideways scroll: the text under a narrow title would be unreadable.
  const desktop = useMediaQuery('(min-width: 64em)');
  const [attachFit, under] = useFieldsFit(
    desktop && shownFields.length > 0,
    JSON.stringify([locale, shown, shownFields.map((f) => f.label), pageIds, Boolean(selection)]),
  );
  const fieldColumns = under ? [] : shownFields;
  const columnIds = under ? shown.filter((id) => !shownFields.some((f) => f.id === id)) : shown;
  // The tick box is a column of its own on the page, pinned with the ID it belongs to.
  const [attach, pins] = usePinnedCells(
    selection ? ['select', ...columnIds] : columnIds,
    pinned.includes('id') ? ['select', ...pinned] : pinned,
  );
  const setTable = useCallback(
    (node: HTMLTableElement | null) => {
      attach(node);
      attachFit(node);
    },
    [attach, attachFit],
  );

  /** A column title: a sort button when the list can be sorted by it. */
  const head = (id: CaseSort, name: string, className: string) => {
    const cell = pins.cell(id, cn(CELL, className));
    return onSort ? (
      <SortableHead id={id} name={name} sort={sort} onSort={onSort} {...cell}>
        {t(name)}
      </SortableHead>
    ) : (
      <TableHead {...cell}>{t(name)}</TableHead>
    );
  };

  return (
    <Table ref={setTable} stickyHead>
      <TableHeader>
        <TableRow className="bg-muted hover:bg-muted">
          {selection && (
            <TableHead {...pins.cell('select', SELECT_CELL)}>
              <Checkbox
                aria-label={t('Select all cases on this page')}
                checked={
                  selectedOnPage === 0
                    ? false
                    : selectedOnPage === pageIds.length
                      ? true
                      : 'indeterminate'
                }
                onCheckedChange={(on) => selection.setAll(pageIds, on === true)}
              />
            </TableHead>
          )}
          {head('id', 'ID', 'w-[84px]')}
          {show('priority') && (
            <TableHead {...pins.cell('priority', 'w-9 px-0 text-center')} title={t('Priority')}>
              <span aria-hidden="true">{t('Pri.')}</span>
              <span className="sr-only">{t('Priority')}</span>
            </TableHead>
          )}
          {head('title', 'Title', 'min-w-[116px]')}
          {show('type') && <TableHead {...pins.cell('type', CELL)}>{t('Type')}</TableHead>}
          {show('owner') && head('owner', 'Owner', 'w-[124px]')}
          {show('status') && <TableHead {...pins.cell('status', CELL)}>{t('Status')}</TableHead>}
          {fieldColumns.map((f) => (
            <TableHead
              key={f.id}
              {...pins.cell(
                f.id,
                cn(CELL, 'max-w-[220px] [overflow-wrap:anywhere] whitespace-normal'),
              )}
            >
              {/* The floor of a narrow column: cells alone do not hold a minimum width. */}
              <span className="block min-w-[72px]">{f.label}</span>
            </TableHead>
          ))}
          {show('updated') && head('updated', 'Updated', 'w-[88px]')}
        </TableRow>
      </TableHeader>
      <TableBody>
        {cases.map((c) => {
          const active = c.id === activeId;
          return (
            <Fragment key={c.id}>
              <TableRow
                data-state={active ? 'selected' : undefined}
                aria-selected={active}
                aria-label={`${c.displayId} ${c.title}`}
                tabIndex={0}
                className={cn(
                  'cursor-pointer bg-card focus-visible:bg-muted focus-visible:outline-none',
                  // With a second line the two rows are one case: no line between, one highlight.
                  under && 'peer border-b-0 [&:has(+tr:hover)]:bg-sidebar',
                )}
                onClick={() => onOpen(c)}
                onKeyDown={(e) => {
                  if (e.target !== e.currentTarget) return;
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onOpen(c);
                  }
                }}
              >
                {selection && (
                  <TableCell
                    {...pins.cell('select', SELECT_CELL)}
                    rowSpan={under ? 2 : undefined}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Checkbox
                      aria-label={t('Select {displayId}', { displayId: c.displayId })}
                      checked={selection.ids.has(c.id)}
                      onCheckedChange={() => selection.toggle(c.id)}
                    />
                  </TableCell>
                )}
                <TableCell {...pins.cell('id', CELL)} rowSpan={under ? 2 : undefined}>
                  <MonoId>{c.displayId}</MonoId>
                  {c.code && (
                    <p
                      className="line-clamp-3 w-[76px] font-mono text-xs [overflow-wrap:anywhere] whitespace-normal text-muted-foreground"
                      title={c.code}
                    >
                      {c.code}
                    </p>
                  )}
                </TableCell>
                {show('priority') && (
                  <TableCell {...pins.cell('priority', 'px-0 text-center')}>
                    <CasePriorityLabel priority={c.priority} compact />
                  </TableCell>
                )}
                <TableCell {...pins.cell('title', cn(CELL, 'whitespace-normal', under && 'pb-1'))}>
                  <p className="line-clamp-3 text-sm font-medium" title={c.title}>
                    {c.title}
                  </p>
                  {((showSection && c.sectionPath.length > 0) || c.tags.length > 0) && (
                    <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
                      {showSection && c.sectionPath.length > 0 && (
                        <span className="min-w-0 truncate text-xs text-muted-foreground">
                          {c.sectionPath.join(' › ')}
                        </span>
                      )}
                      <TagList tags={c.tags} max={3} wrap={under} />
                    </div>
                  )}
                </TableCell>
                {show('type') && (
                  <TableCell {...pins.cell('type', CELL)}>
                    <CaseTypeBadge type={c.caseType} />
                  </TableCell>
                )}
                {show('owner') && (
                  <TableCell {...pins.cell('owner', cn(CELL, 'max-w-[150px]'))}>
                    {c.owner ? (
                      <span
                        className="flex min-w-0 items-center gap-1.5 text-sm"
                        title={c.owner.displayName}
                      >
                        <UserAvatar user={c.owner} size={22} />
                        <span className="line-clamp-2 min-w-0 flex-1">{c.owner.displayName}</span>
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </TableCell>
                )}
                {show('status') && (
                  <TableCell {...pins.cell('status', CELL)}>
                    <CaseStatusBadge status={c.status} />
                  </TableCell>
                )}
                {fieldColumns.map((f) => (
                  <TableCell
                    key={f.id}
                    {...pins.cell(
                      f.id,
                      cn(CELL, 'max-w-[220px] [overflow-wrap:anywhere] whitespace-normal'),
                    )}
                  >
                    <p
                      className="line-clamp-3 text-sm whitespace-pre-line"
                      title={c.custom[f.key] || undefined}
                    >
                      {c.custom[f.key] || '—'}
                    </p>
                  </TableCell>
                ))}
                {show('updated') && (
                  <TableCell {...pins.cell('updated', CELL)}>
                    <span
                      className="text-sm text-muted-foreground"
                      title={formatDateTime(c.updatedAt)}
                    >
                      {formatRelative(c.updatedAt)}
                    </span>
                  </TableCell>
                )}
              </TableRow>
              {under && (
                <TableRow
                  data-state={active ? 'selected' : undefined}
                  className="cursor-pointer bg-card peer-focus-visible:bg-muted peer-hover:bg-sidebar"
                  onClick={() => onOpen(c)}
                >
                  <TableCell colSpan={columnIds.length - 1} className={cn(CELL, 'pt-0')}>
                    <FieldLines fields={shownFields} values={c.custom} />
                  </TableCell>
                </TableRow>
              )}
            </Fragment>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** The custom fields of a case on a line of their own, across the row, when columns do not fit. */
function FieldLines({
  fields,
  values,
}: {
  fields: readonly FieldDef[];
  values: TestCaseDTO['custom'];
}) {
  return (
    <dl className="grid grid-cols-2 gap-x-4 gap-y-0.5 text-xs whitespace-normal">
      {fields.map((f) => (
        <div
          key={f.key}
          className="line-clamp-2 min-w-0 [overflow-wrap:anywhere] only:col-span-2"
          title={values[f.key] || undefined}
        >
          <dt className="mr-1 inline text-muted-foreground">{f.label}:</dt>
          <dd className="inline">{values[f.key] || '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
