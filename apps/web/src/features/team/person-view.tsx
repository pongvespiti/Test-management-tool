'use client';

import {
  type TeamLoadDTO,
  type TeamLoadRowDTO,
  type TeamRunDTO,
  type TeamTopicsDTO,
} from '@tmt/shared';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { UserAvatar } from '@/features/collab/user-avatar';
import { formatNumber, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useTeamRuns, type TeamQueryFilters } from '@/services/team';
import { useHand } from './hand-context';
import { loadedRuns, RunRows, RunsStatus } from './run-list';
import { sortPeople } from './team-model';
import { ColumnTitles } from './team-list';
import { TOUCH, TOUCH_SQUARE } from './team-grid';
import { workTime } from './work-time';

function Figure({ value, label, alarm }: { value: string; label: string; alarm?: boolean }) {
  return (
    <div>
      <p className={`text-base font-bold tabular-nums ${alarm ? 'text-destructive' : ''}`}>
        {value}
      </p>
      <p className="text-[12px] text-muted-foreground">{label}</p>
    </div>
  );
}

function Figures({ row, releases }: { row: TeamLoadRowDTO; releases: TeamLoadDTO['releases'] }) {
  const t = useT();
  const perRelease = row.left.byRelease
    .map((p) => {
      const name = releases.find((r) => r.id === p.releaseId)?.name ?? t('No release');
      return `${name}: ${formatNumber(p.cases)}`;
    })
    .join(' · ');
  return (
    <div className="flex flex-wrap gap-x-8 gap-y-2">
      <Figure value={formatNumber(row.runs.all)} label={t('All runs')} />
      <Figure value={formatNumber(row.runs.open)} label={t('Open|runs')} />
      <Figure
        value={formatNumber(row.runs.overdue)}
        label={t('Overdue')}
        alarm={row.runs.overdue > 0}
      />
      <Figure
        value={t('{cases} left', { cases: pluralize(row.left.cases, 'case') })}
        label={perRelease}
      />
      <Figure value={workTime(row.left.minutes) || '—'} label={t('Time left')} />
      <Figure value={formatNumber(row.cases.recent)} label={t('Tested in 7 days')} />
      {row.inOthers.runs > 0 && (
        <Figure
          value={formatNumber(row.inOthers.cases)}
          label={t('cases in {runs} of others', { runs: pluralize(row.inOthers.runs, 'run') })}
        />
      )}
    </div>
  );
}

/** The opened person's runs: nearest due date first, the finished ones folded at the end. */
function PersonRuns({
  projectId,
  filters,
  person,
}: {
  projectId: number;
  filters: TeamQueryFilters;
  person: number;
}) {
  const t = useT();
  const { handouts } = useHand();
  const [doneOpen, setDoneOpen] = useState(false);
  const split = !filters.view && !filters.q;
  const runs = useTeamRuns(projectId, {
    ...filters,
    sort: 'due',
    ...(split && { view: 'unfinished' }),
  });
  const done = useTeamRuns(
    projectId,
    { ...filters, sort: 'due', state: 'done' },
    split && doneOpen,
  );
  const mine = (r: TeamRunDTO) => r.tester?.id === person;
  const list = handouts.shown(loadedRuns(runs), mine);
  const doneCount = done.data?.pages[0]?.total;
  return (
    <>
      <RunRows projectId={projectId} runs={list} label={t('Runs of this person')} />
      <RunsStatus query={runs} />
      {!runs.isPending && !runs.isError && list.length === 0 && (
        <p className="border-t px-4 py-3 text-[13px] text-muted-foreground">
          {t('No run matches')}
        </p>
      )}
      {split && (
        <>
          <div className="border-t px-4 py-1.5">
            <Button
              variant="ghost"
              size="sm"
              className={TOUCH}
              aria-expanded={doneOpen}
              onClick={() => setDoneOpen((v) => !v)}
            >
              {doneCount === undefined
                ? t('Done runs')
                : t('{count} runs done', { count: formatNumber(doneCount) })}
            </Button>
          </div>
          {doneOpen && (
            <>
              <RunRows projectId={projectId} runs={loadedRuns(done)} label={t('Done runs')} />
              <RunsStatus query={done} />
            </>
          )}
        </>
      )}
    </>
  );
}

export function PersonView({
  projectId,
  person,
  filters,
  load,
  topics,
  onBack,
  onOpen,
}: {
  projectId: number;
  person: number;
  filters: TeamQueryFilters;
  load: TeamLoadDTO | undefined;
  topics: TeamTopicsDTO | undefined;
  onBack: () => void;
  onOpen: (id: number) => void;
}) {
  const t = useT();
  const order = sortPeople(load?.rows ?? [], 'least', () => 0).filter((r) => r.user);
  const at = order.findIndex((r) => r.user!.id === person);
  const row = order[at];
  const step = (by: number) => {
    const next = order[at + by]?.user;
    if (next) onOpen(next.id);
  };
  const oneRelease = typeof load?.release === 'number' ? load.release : null;
  return (
    <div>
      <div className="flex flex-col gap-3 border-t px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Button data-back variant="ghost" size="sm" className={TOUCH} onClick={onBack}>
            <ArrowLeft aria-hidden />
            {t('Everybody')}
          </Button>
          {row?.user && (
            <>
              <UserAvatar user={row.user} size={28} />
              <h2 className="min-w-0 text-base font-semibold break-words">
                {row.user.displayName}
              </h2>
            </>
          )}
          <span className="flex-1" />
          <Button
            variant="outline"
            size="icon-sm"
            className={TOUCH_SQUARE}
            aria-label={t('Previous person')}
            disabled={at <= 0}
            onClick={() => step(-1)}
          >
            <ChevronUp aria-hidden />
          </Button>
          <Button
            variant="outline"
            size="icon-sm"
            className={TOUCH_SQUARE}
            aria-label={t('Next person')}
            disabled={at < 0 || at >= order.length - 1}
            onClick={() => step(1)}
          >
            <ChevronDown aria-hidden />
          </Button>
          <Button asChild variant="outline" size="sm" className={TOUCH}>
            <Link href={routes.myWork(projectId, { user: person, release: oneRelease })}>
              {t('Open their work')}
              <ArrowRight aria-hidden />
            </Link>
          </Button>
        </div>
        {row && load && <Figures row={row} releases={load.releases} />}
      </div>
      <div role="treegrid" aria-label={t('Runs of this person')}>
        <ColumnTitles allOpen={false} />
        <PersonRuns key={person} projectId={projectId} filters={filters} person={person} />
      </div>
      {topics && topics.viewCounts.all === 0 && (
        <p className="border-t px-4 py-3 text-[13px] text-muted-foreground">
          {t('This person has no run in the releases shown')}
        </p>
      )}
    </div>
  );
}
