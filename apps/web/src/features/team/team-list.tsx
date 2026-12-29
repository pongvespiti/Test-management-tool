'use client';

import type { TeamReleaseChoice, TeamTopicsDTO, TeamTopicDTO } from '@tmt/shared';
import { MonoId } from '@/components/common/mono-id';
import { Button } from '@/components/ui/button';
import { Refreshing } from '@/features/reports/report-ui';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useTeamRuns, type TeamQueryFilters } from '@/services/team';
import { GroupRow } from './group-row';
import { loadedRuns, RunRows, RunsStatus, type AssignHandler, type RunsQuery } from './run-list';
import { SuiteRuns } from './suite-runs';
import { TEAM_GRID, TOUCH } from './team-grid';
import { toggled, useTeamOpen, type OpenState } from './use-team-open';

interface ListProps {
  projectId: number;
  data: TeamTopicsDTO;
  onAssign: AssignHandler;
}

/** The column titles stay under the app header while the list scrolls. */
function ColumnTitles({ allOpen, onToggleAll }: { allOpen: boolean; onToggleAll: () => void }) {
  const t = useT();
  return (
    <div
      className={`${TEAM_GRID} sticky top-[61px] z-[2] border-t border-b bg-muted text-[12px] font-semibold text-muted-foreground`}
    >
      <span className="flex flex-wrap items-center gap-2">
        {t('Topic › Sub topic › Run')}
        <Button
          variant="link"
          size="sm"
          className={`h-auto p-0 text-[12px] ${TOUCH}`}
          onClick={onToggleAll}
        >
          {allOpen ? t('Fold all') : t('Open all')}
        </Button>
      </span>
      <span className="hidden @xl:block">{t('Tester')}</span>
      <span className="hidden @xl:block">{t('Due date')}</span>
      <span className="hidden @xl:block">{t('Tested|column')}</span>
      <span className="hidden @3xl:block">{t('State')}</span>
    </div>
  );
}

/** Nothing but view "All": topics and sub topics fold, runs load when a sub topic opens. */
function FoldedList({
  projectId,
  release,
  data,
  open,
  change,
  onAssign,
}: ListProps & {
  release: TeamReleaseChoice | undefined;
  open: OpenState;
  change: (next: (prev: OpenState) => Partial<OpenState>) => void;
}) {
  return data.topics.map((topic) => {
    const topicOpen = open.topics.includes(topic.topic);
    return (
      <section key={topic.topic} aria-label={topic.topic}>
        <GroupRow
          level="topic"
          name={topic.topic}
          group={topic}
          narrowed={false}
          open={topicOpen}
          onToggle={() => change((prev) => ({ topics: toggled(prev.topics, topic.topic) }))}
        />
        {topicOpen &&
          topic.suites.map((suite) => {
            const { id, name, prefix } = suite.suite;
            const suiteOpen = open.suites.includes(id);
            return (
              <div key={id}>
                <GroupRow
                  level="suite"
                  name={name}
                  extra={<MonoId>{prefix}</MonoId>}
                  group={suite}
                  narrowed={false}
                  open={suiteOpen}
                  onToggle={() => change((prev) => ({ suites: toggled(prev.suites, id) }))}
                />
                {suiteOpen && (
                  <SuiteRuns
                    projectId={projectId}
                    release={release}
                    suite={suite}
                    doneOpen={open.done.includes(id)}
                    onToggleDone={() => change((prev) => ({ done: toggled(prev.done, id) }))}
                    onAssign={onAssign}
                  />
                )}
              </div>
            );
          })}
      </section>
    );
  });
}

/** A view, search or filter: the matching runs of one paged request, under their topics. */
function NarrowedList({
  projectId,
  data,
  runs,
  closed,
  onToggle,
  onAssign,
}: ListProps & { runs: RunsQuery; closed: string[]; onToggle: (topic: string) => void }) {
  const t = useT();
  const loaded = loadedRuns(runs);
  const runsOf = (topic: TeamTopicDTO) => loaded.filter((r) => r.topic === topic.topic);
  return (
    <>
      {data.topics.map((topic) => {
        const open = !closed.includes(topic.topic);
        const mine = runsOf(topic);
        const missing = topic.matching - mine.length;
        return (
          <section key={topic.topic} aria-label={topic.topic}>
            <GroupRow
              level="topic"
              name={topic.topic}
              group={topic}
              narrowed
              open={open}
              onToggle={() => onToggle(topic.topic)}
            />
            {open && (
              <>
                <RunRows
                  projectId={projectId}
                  runs={mine}
                  label={t('Runs of {name}', { name: topic.topic })}
                  onAssign={onAssign}
                />
                {runs.hasNextPage && missing > 0 && (
                  <p className="border-t px-4 py-2 text-[12px] text-muted-foreground @xl:pl-14">
                    {t('{count} more runs further down the list', { count: formatNumber(missing) })}
                  </p>
                )}
              </>
            )}
          </section>
        );
      })}
      <RunsStatus query={runs} />
    </>
  );
}

export function TeamList({
  projectId,
  release,
  filters,
  narrowed,
  data,
  stale,
  onAssign,
}: ListProps & {
  release: TeamReleaseChoice | undefined;
  filters: TeamQueryFilters;
  narrowed: boolean;
  /** `data` is still that of the choice before. */
  stale: boolean;
}) {
  const [open, change] = useTeamOpen(projectId);
  const runs = useTeamRuns(projectId, { ...filters, sort: 'group' }, narrowed);
  const topics = data.topics.map((g) => g.topic);
  const allOpen = narrowed
    ? !topics.some((topic) => open.closed.includes(topic))
    : topics.every((topic) => open.topics.includes(topic));
  const toggleAll = () =>
    change(() =>
      narrowed
        ? { closed: allOpen ? topics : [] }
        : // Down to the sub topics only: no run is asked for.
          { topics: allOpen ? [] : topics, suites: [], done: [] },
    );
  return (
    <>
      <ColumnTitles allOpen={allOpen} onToggleAll={toggleAll} />
      <Refreshing active={stale || (narrowed && runs.isPlaceholderData)}>
        {narrowed ? (
          <NarrowedList
            projectId={projectId}
            data={data}
            runs={runs}
            closed={open.closed}
            onToggle={(topic) => change((prev) => ({ closed: toggled(prev.closed, topic) }))}
            onAssign={onAssign}
          />
        ) : (
          <FoldedList
            projectId={projectId}
            release={release}
            data={data}
            open={open}
            change={change}
            onAssign={onAssign}
          />
        )}
      </Refreshing>
    </>
  );
}
