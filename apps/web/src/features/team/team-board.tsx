'use client';

import type { UserRef } from '@tmt/shared';
import { useCallback, useRef, useState } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { isReleaseGone, ReleaseGone } from '@/features/topics/release-gone';
import { up, useMediaQuery } from '@/hooks/use-media-query';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useT } from '@/lib/i18n';
import { useProject } from '@/providers/project-provider';
import { useOptions } from '@/services/options';
import { useAssignees } from '@/services/runs';
import { useTeamLoad, useTeamTopics } from '@/services/team';
import { AssignPanel } from './assign-panel/assign-panel';
import { HandBar } from './hand-bar';
import { HandProvider } from './hand-context';
import { HandoutNotice } from './handout-notice';
import { withHeldTopics } from './held';
import { ListEmpty } from './list-empty';
import { ListFooter } from './list-footer';
import { Outside } from './outside';
import { useNoticeText } from './notice-text';
import { PeoplePanel } from './people-panel';
import { inPeopleFilter, PeopleTable } from './people-table';
import { PersonView } from './person-view';
import { inChoice } from './preview';
import { ReleaseButtons } from './release-buttons';
import { SkeletonRows } from './run-list';
import { TeamBar } from './team-bar';
import { TeamList } from './team-list';
import {
  isNarrowed,
  isPeopleTable,
  NO_FILTERS,
  parseTeamUrl,
  PEOPLE_FILTERS,
  teamQueryFilters,
  withTeamChoices,
  type PeopleFilter,
  type TeamChoices,
} from './team-url';
import { useHandActions } from './use-hand-actions';
import { useHandouts } from './use-handouts';
import { usePersonFocus } from './use-person-focus';
import { useTicks } from './use-ticks';
import { useTreeKeys } from './use-tree-keys';

export function TeamBoard({ projectId, projectName }: { projectId: number; projectName: string }) {
  const t = useT();
  const { can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const choices = parseTeamUrl(params);
  const filters = teamQueryFilters(choices);
  const narrowed = isNarrowed(choices);
  const byPeople = choices.by === 'people';
  const table = isPeopleTable(choices);
  const opened = byPeople ? choices.person : undefined;
  const query = useTeamTopics(projectId, filters);
  // What the menus offer does not depend on the filters in use.
  const base = useTeamTopics(projectId, { release: choices.release });
  const load = useTeamLoad(projectId, choices.release);
  const assignees = useAssignees(projectId);
  const options = useOptions();
  const listRef = useRef<HTMLDivElement>(null);
  const wide = useMediaQuery(up('xl'));
  const tablet = useMediaQuery(up('md'));
  const data = query.data;
  const current = data?.release ?? load.data?.release ?? choices.release;
  const today = data?.today ?? load.data?.today ?? '';

  const people = new Map<number, UserRef>(
    [...(assignees.data ?? []), ...(load.data?.rows.flatMap((r) => r.user ?? []) ?? [])].map(
      (u) => [u.id, u],
    ),
  );
  const ticks = useTicks(projectId, filters, choices.person);
  const handouts = useHandouts(projectId, {
    view: JSON.stringify(choices),
    today,
    max: options.data?.team.assignMaxRuns,
    people,
    onDone: ticks.drop,
  });
  const actions = useHandActions(ticks, handouts, listRef, wide);
  const notice = useNoticeText(handouts, people);
  const onKeys = useTreeKeys(listRef, {
    onFind: () => ticks.picks.length > 0 && actions.goToFind(),
    onEscape: () => ticks.clear(),
  });

  const change = useCallback(
    (next: Partial<TeamChoices>) => setParams((prev) => withTeamChoices(prev, next)),
    [setParams],
  );
  // Opening a person is a step Back returns from.
  const go = (next: Partial<TeamChoices>) =>
    setParams((prev) => withTeamChoices(prev, { ...NO_FILTERS, ...next }), { push: true });
  const [lastPerson, setLastPerson] = useState<number>();
  const openPerson = (person: number) => {
    setLastPerson(person);
    go({ by: 'people', person });
  };
  usePersonFocus(listRef, { last: lastPerson, opened, table });
  const pickPerson = (person: number | undefined) => {
    if (byPeople) {
      if (person !== undefined) openPerson(person);
      return;
    }
    change({ person, ...(person && choices.view === 'noTester' && { view: 'all' as const }) });
  };

  if (isReleaseGone(query.error) || isReleaseGone(load.error)) {
    return (
      <>
        <PageHeader help="team" eyebrow={projectName} title="Team" />
        <ReleaseGone onShowCurrent={() => change({ release: undefined })} />
      </>
    );
  }

  const activeIds = new Set(
    load.data?.releases.filter((r) => r.status === 'active').map((r) => r.id),
  );
  const listedPeople = load.data?.rows.filter((r) => r.user) ?? [];
  const whoCounts = load.data
    ? (Object.fromEntries(
        (['all', ...PEOPLE_FILTERS] as const).map((who) => [
          who,
          listedPeople.filter((r) => inPeopleFilter(r, who === 'all' ? undefined : who)).length,
        ]),
      ) as Record<PeopleFilter | 'all', number>)
    : undefined;
  // Rows just handed out keep their topic on screen until the view changes.
  const shownData = data && {
    ...data,
    topics: narrowed
      ? withHeldTopics(base.data?.topics ?? [], data.topics, handouts.held)
      : data.topics,
  };

  const canAssign = can('assignTopics');
  // Also without a pick: the second choice, "Counting" and its failure are in the panel.
  const picking =
    canAssign && (ticks.picks.length + ticks.offered.length > 0 || ticks.counting || ticks.failed);
  const panel = (showChosen: boolean) => (
    <AssignPanel
      picks={ticks.picks}
      loads={load.data?.rows}
      people={assignees.data ?? []}
      onLoadAgain={load.isError ? () => void load.refetch() : undefined}
      choice={load.data?.release ?? 'all'}
      activeIds={activeIds}
      today={today}
      hidden={table ? ticks.picks.length : ticks.hidden.length}
      onShowHidden={() => {
        const hidden = table ? ticks.picks : ticks.picks.filter((p) => ticks.hidden.includes(p.id));
        const outside =
          current !== undefined && hidden.some((p) => !inChoice(p, { choice: current, activeIds }));
        change({ ...NO_FILTERS, by: undefined, ...(outside && { release: 'all' }) });
      }}
      offered={ticks.offered.length}
      onInclude={ticks.includeOffered}
      counting={ticks.counting}
      countFailed={ticks.failed}
      onCountAgain={ticks.recount}
      disabled={handouts.progress !== null || !options.data || ticks.unsure}
      onAssign={(target, due) => void actions.assign(target, due)}
      onRemove={(id) => ticks.remove([id])}
      onClear={ticks.clear}
      onLeave={() => {
        actions.setSheet(false);
        actions.toList();
      }}
      findRef={actions.findRef}
      showChosen={showChosen}
    />
  );
  const noticeCard = notice.visible ? (
    <HandoutNotice
      text={notice}
      handouts={handouts}
      undoRef={actions.undoRef}
      onUndo={() => void actions.undo(handouts.latestUndo)}
    />
  ) : null;

  const loadStates = load.isPending ? (
    <SkeletonRows count={6} label={t('Loading the load per person')} />
  ) : load.isError ? (
    <div className="p-3">
      <ErrorAlert
        title={t('Could not load the load per person')}
        error={load.error}
        onRetry={() => void load.refetch()}
      />
    </div>
  ) : null;

  const peoplePanel = (rows = load.data?.rows ?? []) =>
    loadStates ?? (
      <PeoplePanel
        projectId={projectId}
        data={{ ...load.data!, rows }}
        choice={load.data!.release}
        person={choices.person}
        noTesterView={choices.view === 'noTester'}
        onPerson={pickPerson}
        onNoTester={() =>
          byPeople
            ? go({ view: 'noTester', by: undefined, person: undefined })
            : change({
                person: undefined,
                view: choices.view === 'noTester' ? 'all' : 'noTester',
              })
        }
      />
    );

  const main = () => {
    if (table) {
      if (loadStates) return loadStates;
      const term = choices.q.trim();
      return tablet ? (
        <PeopleTable
          projectId={projectId}
          data={load.data!}
          term={term}
          who={choices.who}
          onOpen={openPerson}
        />
      ) : (
        peoplePanel(
          load.data!.rows.filter(
            (r) =>
              inPeopleFilter(r, choices.who) &&
              (r.user?.displayName ?? '').toLowerCase().includes(term.toLowerCase()),
          ),
        )
      );
    }
    if (opened !== undefined) {
      return (
        <PersonView
          projectId={projectId}
          person={opened}
          filters={filters}
          load={load.data}
          topics={data}
          onBack={() => go({ by: 'people', person: undefined })}
          onOpen={openPerson}
        />
      );
    }
    if (query.isPending) return <SkeletonRows count={6} label={t('Loading the topics')} />;
    if (query.isError) {
      return (
        <div className="p-3">
          <ErrorAlert
            title={t('Could not load the topics')}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        </div>
      );
    }
    return (
      <>
        {shownData!.topics.length === 0 ? (
          <ListEmpty projectId={projectId} data={data!} choices={choices} onChange={change} />
        ) : (
          <div role="treegrid" aria-label={t('Topics')} aria-multiselectable={canAssign}>
            <TeamList
              projectId={projectId}
              release={choices.release}
              filters={filters}
              narrowed={narrowed}
              data={shownData!}
              stale={query.isPlaceholderData}
            />
          </div>
        )}
        <ListFooter projectId={projectId} data={data!} />
      </>
    );
  };

  // The table takes the whole width until runs are ticked or something was handed out.
  const side = !table || (wide && (picking || notice.visible));
  return (
    <HandProvider
      value={{
        canAssign,
        ticks,
        handouts: { ...handouts, undo: actions.undo },
        tickRow: actions.tickRow,
        assignRow: actions.assignRow,
        openPerson,
      }}
    >
      <PageHeader
        help="team"
        eyebrow={projectName}
        title="Team"
        actions={
          data && current !== undefined ? (
            <ReleaseButtons
              data={data}
              current={choices.release ?? current}
              onPick={(release) => change({ release })}
            />
          ) : undefined
        }
      />
      {/* Not `overflow-hidden`: it would stop the column titles from staying in view. */}
      <div data-team-phone className="rounded-xl border bg-card shadow-card">
        <TeamBar
          choices={choices}
          base={base.data}
          people={load.data?.rows ?? []}
          viewCounts={data?.viewCounts}
          whoCounts={whoCounts}
          onChange={change}
          onSwitch={(on) => go({ by: on ? 'people' : undefined, person: undefined })}
        />
        {data && <Outside data={data} onShowAll={() => change({ release: 'all' })} />}
        <p role="status" aria-live="polite" className="sr-only">
          {[notice.headline, ...notice.lines, notice.problem].filter(Boolean).join('. ')}
        </p>
        <div className={side ? 'grid xl:grid-cols-[minmax(0,1fr)_340px]' : 'grid'}>
          <div
            ref={listRef}
            tabIndex={-1}
            onKeyDown={onKeys}
            className="@container min-w-0 scroll-mt-20 outline-none"
          >
            {main()}
          </div>
          {side && (
            <aside
              aria-label={t('Load per person')}
              className="min-w-0 border-t xl:sticky xl:top-[61px] xl:max-h-[calc(100dvh-61px)] xl:self-start xl:overflow-y-auto xl:border-t-0 xl:border-l"
            >
              {wide && noticeCard}
              {wide && picking ? panel(true) : table ? null : peoplePanel()}
            </aside>
          )}
        </div>
        {!wide && (
          <HandBar
            picks={picking ? ticks.picks : []}
            pending={picking}
            offered={ticks.offered.length}
            onInclude={ticks.includeOffered}
            counting={ticks.counting}
            failed={ticks.failed}
            onCountAgain={ticks.recount}
            notice={noticeCard}
            open={actions.sheet}
            onOpenChange={actions.setSheet}
            findRef={actions.findRef}
            onClosed={actions.onSheetClosed}
          >
            {panel(tablet)}
          </HandBar>
        )}
      </div>
    </HandProvider>
  );
}
