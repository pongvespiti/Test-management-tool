'use client';

import { type TeamLoadDTO, type TeamLoadRowDTO, type TeamReleaseChoice } from '@tmt/shared';
import { ArrowUpDown } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { PersonName } from './person-name';
import { TOUCH } from './team-grid';
import { otherActiveLeft, sortPeople, type PeopleOrder } from './team-model';
import { workTime } from './work-time';

const COLUMNS =
  'grid grid-cols-[minmax(0,1fr)_52px_84px_44px] items-center gap-x-1.5 px-3 max-md:grid-cols-[minmax(0,1fr)_48px_72px_32px]';
/** One shade per release, so that the parts of a bar can be told apart. */
export const PART_SHADES = [
  'bg-primary',
  'bg-primary/60',
  'bg-primary/35',
  'bg-muted-foreground/50',
];

/** Cases left as a bar (parts per release) with the number. */
function Left({
  row,
  extra,
  most,
  releases,
}: {
  row: TeamLoadRowDTO;
  extra: number;
  most: number;
  releases: TeamLoadDTO['releases'];
}) {
  const t = useT();
  const nameOf = (id: number | null) =>
    id === null ? t('No release') : (releases.find((r) => r.id === id)?.name ?? String(id));
  const parts = row.left.byRelease;
  const title = [
    ...parts.map((p) => `${nameOf(p.releaseId)}: ${formatNumber(p.cases)}`),
    workTime(row.left.minutes),
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <span className="flex items-center gap-2" title={title}>
      <span aria-hidden className="flex h-1.5 w-9 flex-none overflow-hidden rounded-full bg-muted">
        {parts.map((p, i) => (
          <span
            key={p.releaseId ?? 'none'}
            className={PART_SHADES[i % PART_SHADES.length]}
            style={{ width: `${(p.cases / Math.max(most, 1)) * 100}%` }}
          />
        ))}
      </span>
      <span className="flex flex-col text-right leading-4">
        <b className="font-semibold">{formatNumber(row.left.cases)}</b>
        {extra > 0 && (
          <span className="text-[11px] text-muted-foreground">+{formatNumber(extra)}</span>
        )}
      </span>
    </span>
  );
}

export function PeoplePanel({
  projectId,
  data,
  choice,
  person,
  noTesterView,
  onPerson,
  onNoTester,
}: {
  projectId: number;
  data: TeamLoadDTO;
  choice: TeamReleaseChoice;
  person: number | undefined;
  noTesterView: boolean;
  onPerson: (id: number | undefined) => void;
  onNoTester: () => void;
}) {
  const t = useT();
  const [order, setOrder] = useState<PeopleOrder>('least');
  const activeIds = new Set(data.releases.filter((r) => r.status === 'active').map((r) => r.id));
  const extra = (row: TeamLoadRowDTO) => otherActiveLeft(row, choice, activeIds);
  const rows = sortPeople(data.rows, order, extra);
  const most = Math.max(...rows.map((r) => r.left.cases), 0);
  const oneRelease = typeof choice === 'number' ? choice : null;
  const time = workTime(data.total.left.minutes);
  return (
    <>
      <div className="flex items-center gap-2 px-3 py-2">
        <h2 className="text-sm font-semibold">
          {t('People')}{' '}
          <span className="font-normal text-muted-foreground">
            {rows.filter((r) => r.user).length}
          </span>
        </h2>
        <Button
          variant="ghost"
          size="sm"
          className={cn('ml-auto text-[13px]', TOUCH)}
          onClick={() => setOrder((o) => (o === 'least' ? 'most' : 'least'))}
        >
          {order === 'least' ? t('Least left first') : t('Most left first')}
          <ArrowUpDown aria-hidden />
        </Button>
      </div>
      {rows.some((r) => extra(r) > 0) && (
        <p className="px-3 pb-1 text-[12px] text-muted-foreground">
          {t('+ is the cases left in the other releases being tested')}
        </p>
      )}
      <div
        aria-hidden
        className={cn(COLUMNS, 'border-y bg-muted py-1.5 text-[12px] text-muted-foreground')}
      >
        <span>{t('Person')}</span>
        <span title={t('Runs still to hand in / all runs')}>{t('Open/all')}</span>
        <span>{t('Cases left')}</span>
        <span className="text-right">{t('Overdue')}</span>
      </div>
      <ul aria-label={t('People')} className="divide-y tabular-nums">
        {rows.map((row) => {
          const name = row.user?.displayName ?? t('No tester|team');
          return (
            <li
              key={row.user?.id ?? 'none'}
              aria-label={name}
              className={cn(
                COLUMNS,
                'group/row py-1.5 text-[13px]',
                !row.user && 'bg-warning/10',
                row.user && person === row.user.id && 'bg-accent',
              )}
            >
              {row.user ? (
                <span className="flex min-w-0 flex-col">
                  <PersonName
                    projectId={projectId}
                    user={row.user}
                    releaseId={oneRelease}
                    picked={person === row.user.id}
                    onPick={() => onPerson(person === row.user!.id ? undefined : row.user!.id)}
                  />
                  {!row.canReceive && (
                    <span className="pl-8 text-[11px] text-muted-foreground">
                      {t('Cannot be given runs')}
                    </span>
                  )}
                </span>
              ) : (
                <button
                  type="button"
                  aria-pressed={noTesterView}
                  onClick={onNoTester}
                  className={cn(
                    'rounded px-1 text-left font-semibold text-warning outline-none hover:underline focus-visible:ring-2 focus-visible:ring-ring',
                    TOUCH,
                  )}
                >
                  {name}
                </button>
              )}
              <span
                aria-label={t('{open} open of {all} runs', {
                  open: formatNumber(row.runs.open),
                  all: formatNumber(row.runs.all),
                })}
              >
                <b className="font-semibold">{formatNumber(row.runs.open)}</b>
                {row.user && (
                  <span className="text-muted-foreground"> / {formatNumber(row.runs.all)}</span>
                )}
              </span>
              <Left row={row} extra={extra(row)} most={most} releases={data.releases} />
              <span
                className={cn(
                  'text-right',
                  row.runs.overdue ? 'font-semibold text-destructive' : 'text-muted-foreground',
                )}
              >
                {formatNumber(row.runs.overdue)}
              </span>
            </li>
          );
        })}
      </ul>
      <p className="flex flex-wrap justify-between gap-2 border-t px-3 py-2 text-[13px]">
        <b>{t('Whole team')}</b>
        <span className="text-muted-foreground">
          {t('{count} cases left', { count: formatNumber(data.total.left.cases) })}
          {time && ` · ${time}`}
        </span>
      </p>
    </>
  );
}
