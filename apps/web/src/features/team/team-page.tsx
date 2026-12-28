'use client';

import type { TopicRunDTO } from '@tmt/shared';
import { Layers, SearchX, ShieldAlert } from 'lucide-react';
import { useRef, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { PageHeader } from '@/components/common/page-header';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { ValueMenu } from '@/components/common/value-menu';
import { Button } from '@/components/ui/button';
import { Refreshing, SectionCard } from '@/features/reports/report-ui';
import { WorkloadTable } from '@/features/reports/workload';
import { isReleaseGone, ReleaseGone } from '@/features/topics/release-gone';
import { TopicTree } from '@/features/topics/topic-tree';
import { personName } from '@/features/reports/report-format';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { toId } from '@/lib/forms';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useWorkloadReport } from '@/services/reports';
import { useTopics } from '@/services/topics';
import { useProject } from '@/providers/project-provider';
import { isApiError } from '@/services/client';
import { AssignRunDialog } from './assign-run-dialog';
import { ReleaseChip } from './release-chip';
import { TeamViewMenu } from './team-view-menu';
import { NotHandedOutCard } from './not-handed-out-card';
import { RunAction } from './run-action';
import {
  countTopicGroups,
  filterTopicGroups,
  handOutOf,
  parseTeamQuick,
  type TeamQuick,
} from './team-model';

const QUICK_VIEWS = [
  { id: 'unassigned', label: 'Unassigned' },
  { id: 'overdue', label: 'Overdue' },
] as const satisfies readonly { id: TeamQuick; label: string }[];

/** Managers and leads: who holds which topic, how far they are, and who still needs one. */
export function TeamPage() {
  const t = useT();
  const { project, projectId, can } = useProject();
  if (!can('viewTeam')) {
    return (
      <>
        <PageHeader help="team" eyebrow={project.name} title="Team" />
        <EmptyState
          icon={<ShieldAlert className="size-6" strokeWidth={1.6} />}
          title={t('Only managers and leads can open this page')}
          description={t('Ask a lead of the project to change your role if you need it.')}
        />
      </>
    );
  }
  return <Team projectId={projectId} projectName={project.name} />;
}

function Team({ projectId, projectName }: { projectId: number; projectName: string }) {
  const t = useT();
  const { can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const releaseId = toId(params.get('release'));
  const quick = parseTeamQuick(params.get('show'));
  // Runs without a tester belong to nobody: they are those of the whole release.
  const personId = quick === 'unassigned' ? null : toId(params.get('person'));
  const query = useTopics(projectId, releaseId, personId);
  const personGone = isApiError(query.error) && query.error.code === 'BAD_USER';
  // The release, the total and what is not handed out do not depend on the person who is gone.
  const everyone = useTopics(projectId, releaseId, null, {}, personGone);
  const data = personGone ? everyone.data : query.data;
  const workload = useWorkloadReport(projectId, { releaseId: data?.release?.id ?? releaseId });
  const [text, setText] = useState('');
  const [target, setTarget] = useState<TopicRunDTO | null>(null);
  const topicsRef = useRef<HTMLDivElement>(null);
  const canAssign = can('assignTopics');

  const pickRelease = (next: number | null) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (next) out.set('release', String(next));
      else out.delete('release');
      return out;
    });

  const show = (next: { person?: number | null; quick?: TeamQuick | null }) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (next.person !== undefined) out.delete('person');
      if (next.person) out.set('person', String(next.person));
      if (next.quick !== undefined) out.delete('show');
      if (next.quick) out.set('show', next.quick);
      // The two exclude each other; the last choice wins.
      if (next.quick === 'unassigned') out.delete('person');
      else if (next.person && out.get('show') === 'unassigned') out.delete('show');
      return out;
    });

  const people = (workload.data ?? []).flatMap((r) => (r.user ? [r.user] : []));
  const picked = people.find((u) => u.id === personId) ?? data?.user ?? null;
  const topics = data ? filterTopicGroups(data.topics, quick, text) : [];
  const shown = countTopicGroups(topics);
  const handOut = data ? handOutOf(data, text) : null;
  const quickCounts: Record<TeamQuick, number | undefined> = {
    unassigned: handOut?.count ?? undefined,
    overdue:
      data && !personGone
        ? countTopicGroups(filterTopicGroups(data.topics, 'overdue', text)).runs
        : undefined,
  };
  const filters: FilterField[] = [
    {
      id: 'person',
      label: 'Person',
      chip: personId === null ? null : picked ? personName(picked) : String(personId),
      onRemove: () => show({ person: null }),
      menu: (
        <ValueMenu
          name="Person"
          single
          options={people.map((u) => ({ value: String(u.id), label: personName(u) }))}
          selected={personId === null ? [] : [String(personId)]}
          onChange={([v]) => show({ person: v ? Number(v) : null })}
        />
      ),
    },
  ];

  if (isReleaseGone(query.error)) {
    return (
      <>
        <PageHeader help="team" eyebrow={projectName} title="Team" />
        <ReleaseGone onShowCurrent={() => pickRelease(null)} />
      </>
    );
  }

  return (
    <>
      <PageHeader
        help="team"
        eyebrow={projectName}
        title="Team"
        subtitle={t(
          'Who holds which topic in a release, how far they are, and what still has no owner.',
        )}
        actions={
          data && data.releases.length > 0 ? (
            <ReleaseChip releases={data.releases} current={data.release} onPick={pickRelease} />
          ) : undefined
        }
      />
      <div className="flex flex-col gap-6">
        <SectionCard
          title={t('Load per person')}
          subtitle={t('Open work in the release. Click a person to filter the topics below.')}
        >
          <QueryState query={workload}>
            {workload.data && workload.data.length > 0 ? (
              <WorkloadTable
                rows={workload.data}
                picked={personId}
                onPick={(id) => show({ person: id })}
                releaseId={data?.release?.id ?? releaseId}
                openRuns={data?.openRuns ?? null}
              />
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                {t('No open work in this release.')}
              </p>
            )}
          </QueryState>
        </SectionCard>

        {/* Takes the focus from a button that goes away when it changes the list. */}
        <div ref={topicsRef} tabIndex={-1} className="scroll-mt-20 outline-none">
          <SectionCard
            title={t('Topics')}
            subtitle={t(
              'Topic › suite › run. Open a run for its sections. Hand a run to one person with its button.',
            )}
            flush
          >
            <FilterBar
              search={
                <SearchInput
                  value={text}
                  onValueChange={setText}
                  aria-label={t('Search suite, run or person')}
                  placeholder={t('Search suite, run or person')}
                  className="w-[260px]"
                />
              }
              quick={
                <QuickViews
                  label="Quick filters"
                  views={QUICK_VIEWS.map((v) => ({ ...v, count: quickCounts[v.id] }))}
                  active={quick}
                  onSelect={(id) => show({ quick: id === quick ? null : parseTeamQuick(id) })}
                />
              }
              filters={filters}
              view={
                <div className="flex items-center gap-3">
                  {data && !personGone && (
                    <span className="text-[13px] whitespace-nowrap text-muted-foreground">
                      {pluralize(shown.topics, 'topic')} · {pluralize(shown.runs, 'run')}
                    </span>
                  )}
                  <TeamViewMenu grouping="topic-suite" />
                </div>
              }
              onClearAll={() => {
                setText('');
                show({ person: null, quick: null });
              }}
            />
            {personGone ? (
              <EmptyState
                compact
                icon={<SearchX className="size-6" strokeWidth={1.6} />}
                title={t('This person has no work in this project')}
                description={t(
                  'They are not a member, and no run or case is given to them any more.',
                )}
                action={
                  <Button
                    variant="outline"
                    onClick={() => {
                      topicsRef.current?.focus();
                      show({ person: null });
                    }}
                  >
                    {t('Show everyone')}
                  </Button>
                }
              />
            ) : (
              <QueryState query={query}>
                {data && (
                  <Refreshing active={query.isFetching}>
                    {topics.length === 0 ? (
                      <EmptyState
                        compact
                        icon={<Layers className="size-6" strokeWidth={1.6} />}
                        title={
                          data.topics.length === 0 && data.user
                            ? t('This person has no runs in this release')
                            : data.topics.length === 0
                              ? t('No runs in this release')
                              : t('No topic matches the filter')
                        }
                        description={
                          data.topics.length === 0 && !data.user
                            ? t('Create runs under a plan of the release, then hand them out here.')
                            : t('Change or clear the filters to see the topics again.')
                        }
                      />
                    ) : (
                      <div>
                        <TopicTree
                          projectId={projectId}
                          topics={topics}
                          userId={data.user?.id ?? null}
                          action={
                            canAssign
                              ? (run) => <RunAction run={run} onAssign={() => setTarget(run)} />
                              : undefined
                          }
                        />
                      </div>
                    )}
                  </Refreshing>
                )}
              </QueryState>
            )}
          </SectionCard>
        </div>

        {handOut && (
          <NotHandedOutCard
            handOut={handOut}
            onShowRuns={() => {
              topicsRef.current?.focus();
              setText('');
              show({ quick: 'unassigned' });
            }}
          />
        )}
      </div>
      {target && (
        <AssignRunDialog projectId={projectId} run={target} onClose={() => setTarget(null)} />
      )}
    </>
  );
}
