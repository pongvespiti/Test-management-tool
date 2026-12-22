'use client';

import type { FieldDef, TestCaseDTO } from '@tmt/shared';
import type { CaseSort } from '@tmt/shared';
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
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { fieldColumnId } from './case-columns';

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
  // The tick box is a column of its own on the page, pinned with the ID it belongs to.
  const [attach, pins] = usePinnedCells(
    selection ? ['select', ...shown] : shown,
    pinned.includes('id') ? ['select', ...pinned] : pinned,
  );
  const fieldColumns = fields
    .map((f) => ({ ...f, id: fieldColumnId(f.key) }))
    .filter((f) => show(f.id));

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
    <Table ref={attach}>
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
          {head('title', 'Title', 'min-w-[130px]')}
          {show('type') && <TableHead {...pins.cell('type', CELL)}>{t('Type')}</TableHead>}
          {show('owner') && head('owner', 'Owner', 'w-[124px]')}
          {show('status') && <TableHead {...pins.cell('status', CELL)}>{t('Status')}</TableHead>}
          {fieldColumns.map((f) => (
            <TableHead
              key={f.id}
              {...pins.cell(f.id, cn(CELL, 'max-w-[220px] min-w-[120px] truncate'))}
            >
              {f.label}
            </TableHead>
          ))}
          {show('updated') && head('updated', 'Updated', 'w-[88px]')}
        </TableRow>
      </TableHeader>
      <TableBody>
        {cases.map((c) => {
          const active = c.id === activeId;
          return (
            <TableRow
              key={c.id}
              data-state={active ? 'selected' : undefined}
              aria-selected={active}
              aria-label={`${c.displayId} ${c.title}`}
              tabIndex={0}
              className="cursor-pointer bg-card focus-visible:bg-muted focus-visible:outline-none"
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
                  onClick={(e) => e.stopPropagation()}
                >
                  <Checkbox
                    aria-label={t('Select {displayId}', { displayId: c.displayId })}
                    checked={selection.ids.has(c.id)}
                    onCheckedChange={() => selection.toggle(c.id)}
                  />
                </TableCell>
              )}
              <TableCell {...pins.cell('id', CELL)}>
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
              <TableCell {...pins.cell('title', cn(CELL, 'whitespace-normal'))}>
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
                    <TagList tags={c.tags} max={3} />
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
                  {...pins.cell(f.id, cn(CELL, 'max-w-[220px] min-w-[96px] whitespace-normal'))}
                >
                  <p className="line-clamp-2 text-sm whitespace-pre-line">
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
          );
        })}
      </TableBody>
    </Table>
  );
}
