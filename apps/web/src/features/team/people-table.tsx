'use client';

import { type TeamLoadDTO, type TeamLoadNumbersDTO, type TeamLoadRowDTO } from '@tmt/shared';
import { useState } from 'react';
import { CutText } from '@/components/common/cut-text';
import { SortableHead, type ColumnSort } from '@/components/common/sortable-head';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { PART_SHADES } from './people-panel';
import { PersonName } from './person-name';
import type { PeopleFilter } from './team-url';
import { workTime } from './work-time';

/** The releases get columns of their own up to this many; above, only the bar. */
const RELEASE_COLUMNS = 3;

interface Column {
  id: string;
  label: string;
  value: (row: TeamLoadNumbersDTO) => number;
  text?: (row: TeamLoadNumbersDTO) => string;
  /** Red when above zero. */
  alarm?: boolean;
}

const BEFORE: readonly Column[] = [
  { id: 'all', label: 'All runs', value: (r) => r.runs.all },
  { id: 'done', label: 'Done', value: (r) => r.runs.done },
  { id: 'open', label: 'Open|runs', value: (r) => r.runs.open },
  { id: 'overdue', label: 'Overdue', value: (r) => r.runs.overdue, alarm: true },
  {
    id: 'tested',
    label: 'Tested|column',
    value: (r) => r.cases.tested,
    text: (r) => `${formatNumber(r.cases.tested)} / ${formatNumber(r.cases.total)}`,
  },
  { id: 'left', label: 'Cases left', value: (r) => r.left.cases },
];

const AFTER: readonly Column[] = [
  {
    id: 'time',
    label: 'Time left',
    value: (r) => r.left.minutes,
    text: (r) => workTime(r.left.minutes) || '—',
  },
  { id: 'ng', label: 'NG', value: (r) => r.cases.ng, alarm: true },
  { id: 'recent', label: 'Last 7 days', value: (r) => r.cases.recent },
];

export const inPeopleFilter = (row: TeamLoadRowDTO, who: PeopleFilter | undefined): boolean =>
  who === undefined || (who === 'overdue' ? row.runs.overdue > 0 : row.left.cases === 0);

const casesIn = (row: TeamLoadNumbersDTO, id: number | null) =>
  row.left.byRelease.find((p) => p.releaseId === id)?.cases ?? 0;

/** Sorted by one column; the row without a tester stays first. */
function sorted(
  rows: readonly TeamLoadRowDTO[],
  columns: readonly Column[],
  sort: ColumnSort,
): TeamLoadRowDTO[] {
  const column = columns.find((c) => c.id === sort.by);
  const sign = sort.dir === 'desc' ? -1 : 1;
  return rows.toSorted((a, b) => {
    const nobody = Number(a.user !== null) - Number(b.user !== null);
    if (nobody !== 0) return nobody;
    const byName = (a.user?.displayName ?? '').localeCompare(b.user?.displayName ?? '');
    return column ? sign * (column.value(a) - column.value(b)) || byName : sign * byName;
  });
}

function Cells({ row, columns }: { row: TeamLoadNumbersDTO; columns: readonly Column[] }) {
  return columns.map((c) => (
    <TableCell
      key={c.id}
      className={cn(
        'px-2 text-right whitespace-nowrap',
        c.alarm && c.value(row) > 0 && 'font-semibold text-destructive',
      )}
    >
      {c.text ? c.text(row) : formatNumber(c.value(row))}
    </TableCell>
  ));
}

function Bar({ row, most, title }: { row: TeamLoadNumbersDTO; most: number; title: string }) {
  return (
    <TableCell className="px-2" title={title}>
      <span aria-hidden className="flex h-1.5 w-16 overflow-hidden rounded-full bg-muted">
        {row.left.byRelease.map((p, i) => (
          <span
            key={p.releaseId ?? 'none'}
            className={PART_SHADES[i % PART_SHADES.length]}
            style={{ width: `${(p.cases / Math.max(most, 1)) * 100}%` }}
          />
        ))}
      </span>
    </TableCell>
  );
}

/** By person: every number of everybody, sorted by any title. */
export function PeopleTable({
  projectId,
  data,
  term,
  who,
  onOpen,
}: {
  projectId: number;
  data: TeamLoadDTO;
  term: string;
  who: PeopleFilter | undefined;
  onOpen: (id: number) => void;
}) {
  const t = useT();
  const [sort, setSort] = useState<ColumnSort>({ by: 'left', dir: 'desc' });
  const ids = [...new Set(data.rows.flatMap((r) => r.left.byRelease.map((p) => p.releaseId)))];
  const nameOf = (id: number | null) =>
    id === null ? t('No release') : (data.releases.find((r) => r.id === id)?.name ?? String(id));
  const releases: Column[] =
    ids.length > RELEASE_COLUMNS
      ? []
      : ids.map((id) => ({
          id: `release-${id}`,
          label: nameOf(id),
          value: (r) => casesIn(r, id),
        }));
  const columns = [...BEFORE, ...releases, ...AFTER];
  const wanted = term.trim().toLowerCase();
  const rows = sorted(data.rows, columns, sort).filter(
    (r) => inPeopleFilter(r, who) && (r.user?.displayName ?? '').toLowerCase().includes(wanted),
  );
  const most = Math.max(...data.rows.map((r) => r.left.cases), 0);
  const titleOf = (row: TeamLoadNumbersDTO) =>
    row.left.byRelease.map((p) => `${nameOf(p.releaseId)}: ${formatNumber(p.cases)}`).join(' · ');
  const oneRelease = typeof data.release === 'number' ? data.release : null;
  const head = (c: Column, asWritten = false) => (
    <SortableHead
      key={c.id}
      id={c.id}
      name={c.label}
      sort={sort}
      onSort={setSort}
      // A release is named as it was written, not in the capitals of a title.
      className={cn('px-2 text-right whitespace-normal', asWritten && 'normal-case!')}
    >
      {t(c.label)}
    </SortableHead>
  );
  const cells = (row: TeamLoadNumbersDTO) => (
    <>
      <Cells row={row} columns={BEFORE} />
      <Bar row={row} most={most} title={titleOf(row)} />
      <Cells row={row} columns={[...releases, ...AFTER]} />
    </>
  );
  return (
    <>
      <Table className="min-w-[760px] text-[13px]" aria-label={t('Load per person')}>
        <TableHeader>
          <TableRow>
            <SortableHead id="person" name="Person" sort={sort} onSort={setSort} className="pl-4">
              {t('Person')}
            </SortableHead>
            {BEFORE.map((c) => head(c))}
            <th className="px-2">
              <span className="sr-only">{t('Cases left by release')}</span>
            </th>
            {releases.map((c) => head(c, true))}
            {AFTER.map((c) => head(c))}
          </TableRow>
        </TableHeader>
        <TableBody className="tabular-nums">
          {rows.map((row) => (
            <TableRow
              key={row.user?.id ?? 'none'}
              data-person={row.user?.id}
              className={cn('group/row', !row.user && 'bg-warning/10')}
            >
              <TableCell className="max-w-[200px] pl-4">
                {row.user ? (
                  <PersonName
                    projectId={projectId}
                    user={row.user}
                    releaseId={oneRelease}
                    picked={false}
                    title={t('Open this person')}
                    onPick={() => onOpen(row.user!.id)}
                  />
                ) : (
                  <CutText text={t('No tester|team')} className="font-semibold text-warning" />
                )}
                {row.runs.completedUnfinished > 0 && (
                  <span className="block pl-8 text-[11px] text-muted-foreground">
                    {t('Plan completed {count}', {
                      count: formatNumber(row.runs.completedUnfinished),
                    })}
                  </span>
                )}
              </TableCell>
              {cells(row)}
            </TableRow>
          ))}
        </TableBody>
        <TableFooter className="tabular-nums">
          <TableRow>
            <TableCell className="pl-4">{t('Total')}</TableCell>
            {cells(data.total)}
          </TableRow>
        </TableFooter>
      </Table>
      {rows.length === 0 && (
        <p className="p-4 text-[13px] text-muted-foreground">{t('Nobody matches')}</p>
      )}
    </>
  );
}
