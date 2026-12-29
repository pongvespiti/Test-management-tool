'use client';

import { formatMinutes, type TeamLoadNumbersDTO, type TeamLoadRowDTO } from '@tmt/shared';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useState } from 'react';
import { SortableHead, type ColumnSort } from '@/components/common/sortable-head';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatNumber } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { PersonName } from './person-name';
import { TOUCH } from './team-grid';

interface Column {
  id: string;
  label: string;
  value: (row: TeamLoadNumbersDTO) => number;
  text?: (row: TeamLoadNumbersDTO, t: TFunction) => string;
}

/** "5 (4 not finished)". */
function runsText({ runs }: TeamLoadNumbersDTO, t: TFunction): string {
  const unfinished = runs.all - runs.done;
  if (runs.all === 0) return '0';
  return unfinished === 0
    ? t('{runs} (all finished)', { runs: formatNumber(runs.all) })
    : t('{runs} ({unfinished} not finished)', {
        runs: formatNumber(runs.all),
        unfinished: formatNumber(unfinished),
      });
}

const COLUMNS: readonly Column[] = [
  { id: 'runs', label: 'Test runs', value: (r) => r.runs.all, text: runsText },
  { id: 'total', label: 'Run cases', value: (r) => r.cases.total },
  { id: 'tested', label: 'Tested|column', value: (r) => r.cases.tested },
  { id: 'ng', label: 'NG', value: (r) => r.cases.ng },
  { id: 'left', label: 'Cases left', value: (r) => r.left.cases },
  {
    id: 'time',
    label: 'Time left',
    value: (r) => r.left.minutes,
    text: (r) => formatMinutes(r.left.minutes) || '—',
  },
  { id: 'recent', label: 'Last 7 days', value: (r) => r.cases.recent },
];

/** Sorted by one column; the row without a tester stays first. */
function sorted(rows: readonly TeamLoadRowDTO[], sort: ColumnSort | null): TeamLoadRowDTO[] {
  const column = COLUMNS.find((c) => c.id === sort?.by);
  const sign = sort?.dir === 'desc' ? -1 : 1;
  return rows.toSorted((a, b) => {
    const nobody = Number(a.user !== null) - Number(b.user !== null);
    if (nobody !== 0) return nobody;
    const byName = (a.user?.displayName ?? '').localeCompare(b.user?.displayName ?? '');
    if (!column) return sort?.by === 'person' ? sign * byName : byName;
    return sign * (column.value(a) - column.value(b)) || byName;
  });
}

function Cells({ row }: { row: TeamLoadNumbersDTO }) {
  const t = useT();
  return COLUMNS.map((c) => (
    <TableCell
      key={c.id}
      className={cn('whitespace-nowrap', c.id === 'ng' && row.cases.ng > 0 && 'text-destructive')}
    >
      {c.text ? c.text(row, t) : formatNumber(c.value(row))}
    </TableCell>
  ));
}

/** Every number of the load per person, folded away under the list. */
export function LoadTable({
  projectId,
  rows,
  total,
  releaseId,
  person,
  onPerson,
}: {
  projectId: number;
  rows: readonly TeamLoadRowDTO[];
  total: TeamLoadNumbersDTO;
  releaseId: number | null;
  person: number | undefined;
  onPerson: (id: number | undefined) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [sort, setSort] = useState<ColumnSort | null>(null);
  const Icon = open ? ChevronDown : ChevronRight;
  return (
    <section aria-label={t('Load per person, all columns')} className="border-t">
      <h2>
        <Button
          variant="ghost"
          className={cn('w-full justify-start rounded-none px-4', TOUCH)}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon aria-hidden />
          {t('Load per person, all columns')}
        </Button>
      </h2>
      {open && (
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow>
              <SortableHead id="person" name="Person" sort={sort} onSort={setSort} className="pl-4">
                {t('Person')}
              </SortableHead>
              {COLUMNS.map((c) => (
                <SortableHead key={c.id} id={c.id} name={c.label} sort={sort} onSort={setSort}>
                  {t(c.label)}
                </SortableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody className="tabular-nums">
            {sorted(rows, sort).map((row) => (
              <TableRow key={row.user?.id ?? 'none'} className="group/row">
                <TableCell className="pl-4">
                  {row.user ? (
                    <PersonName
                      projectId={projectId}
                      user={row.user}
                      releaseId={releaseId}
                      picked={person === row.user.id}
                      onPick={() => onPerson(person === row.user!.id ? undefined : row.user!.id)}
                    />
                  ) : (
                    <span className="text-muted-foreground">{t('No tester|team')}</span>
                  )}
                </TableCell>
                <Cells row={row} />
              </TableRow>
            ))}
          </TableBody>
          <TableFooter className="tabular-nums">
            <TableRow>
              <TableCell className="pl-4">{t('Total')}</TableCell>
              <Cells row={total} />
            </TableRow>
          </TableFooter>
        </Table>
      )}
    </section>
  );
}
