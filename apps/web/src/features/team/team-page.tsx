'use client';

import type { TopicSuiteDTO } from '@tmt/shared';
import { Layers, ShieldAlert, UserPlus } from 'lucide-react';
import { useState } from 'react';
import { ComboboxSelect } from '@/components/common/combobox-select';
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
import { TopicTree } from '@/features/topics/topic-tree';
import { personName } from '@/features/reports/report-format';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useWorkloadReport } from '@/services/reports';
import { useTopics } from '@/services/topics';
import { useProject } from '@/providers/project-provider';
import { AssignSuiteDialog } from './assign-dialog';
import { countTopicGroups, filterTopicGroups, parseTeamQuick, type TeamQuick } from './team-model';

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
  const releaseParam = Number(params.get('release'));
  const releaseId = Number.isInteger(releaseParam) && releaseParam > 0 ? releaseParam : null;
  const personParam = Number(params.get('person'));
  const personId = Number.isInteger(personParam) && personParam > 0 ? personParam : null;
  const quick = parseTeamQuick(params.get('show'));
  const query = useTopics(projectId, releaseId, personId);
  const data = query.data;
  const workload = useWorkloadReport(projectId, { releaseId: data?.release?.id ?? releaseId });
  const [text, setText] = useState('');
  const [target, setTarget] = useState<{ topic: string; suite: TopicSuiteDTO } | null>(null);
  const canAssign = can('assignTopics');

  const pickRelease = (next: number | null) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (next) out.set('release', String(next));
      else out.delete('release');
      return out;
    });

  const setParam = (name: string, value: string | null) =>
    setParams((prev) => {
      const out = new URLSearchParams(prev);
      if (value) out.set(name, value);
      else out.delete(name);
      return out;
    });

  const people = (workload.data ?? []).flatMap((r) => (r.user ? [r.user] : []));
  const picked = people.find((u) => u.id === personId) ?? data?.user ?? null;
  const topics = data ? filterTopicGroups(data.topics, quick, text) : [];
  const shown = countTopicGroups(topics);
  const filters: FilterField[] = [
    {
      id: 'person',
      label: 'Person',
      chip: personId === null ? null : picked ? personName(picked) : String(personId),
      onRemove: () => setParam('person', null),
      menu: (
        <ValueMenu
          name="Person"
          single
          options={people.map((u) => ({ value: String(u.id), label: personName(u) }))}
          selected={personId === null ? [] : [String(personId)]}
          onChange={([v]) => setParam('person', v ?? null)}
        />
      ),
    },
  ];

  const unassigned =
    data?.topics.flatMap((g) =>
      g.suites.flatMap((s) =>
        s.runs.filter((r) => !r.tester).map((r) => ({ topic: g.topic, suite: s, run: r })),
      ),
    ) ?? [];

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
            <div className="flex items-center gap-2">
              <label htmlFor="team-release" className="text-sm font-medium text-muted-foreground">
                {t('Release')}
              </label>
              <ComboboxSelect
                id="team-release"
                className="w-[220px]"
                options={data.releases.map((r) => ({ value: String(r.id), label: r.name }))}
                value={data.release ? String(data.release.id) : null}
                onChange={(v) => pickRelease(v ? Number(v) : null)}
                searchable={data.releases.length > 8}
                emptyText={t('No releases')}
              />
            </div>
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
                onPick={(id) => setParam('person', id === null ? null : String(id))}
              />
            ) : (
              <p className="px-5 py-4 text-sm text-muted-foreground">
                {t('No open work in this release.')}
              </p>
            )}
          </QueryState>
        </SectionCard>

        <SectionCard
          title={t('Topics')}
          subtitle={t(
            'Topic → suite → run → section → case. Hand a suite to one person with its button.',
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
                views={QUICK_VIEWS}
                active={quick}
                onSelect={(id) => setParam('show', id === quick ? null : id)}
              />
            }
            filters={filters}
            onClearAll={() => {
              setText('');
              setParams((prev) => {
                const out = new URLSearchParams(prev);
                out.delete('person');
                out.delete('show');
                return out;
              });
            }}
            below={
              data && (
                <p className="text-[13px] text-muted-foreground">
                  {pluralize(shown.topics, 'topic')} · {pluralize(shown.runs, 'run')}
                </p>
              )
            }
          />
          <QueryState query={query}>
            {data && (
              <Refreshing active={query.isFetching}>
                {topics.length === 0 ? (
                  <EmptyState
                    compact
                    icon={<Layers className="size-6" strokeWidth={1.6} />}
                    title={
                      data.topics.length === 0
                        ? t('No runs in this release')
                        : t('No topic matches the filter')
                    }
                    description={
                      data.topics.length === 0
                        ? t(
                            'Create runs under a plan of the release, then hand their suites out here.',
                          )
                        : t('Change or clear the filters to see the topics again.')
                    }
                  />
                ) : (
                  <div className="px-5 pb-5">
                    <TopicTree
                      projectId={projectId}
                      topics={topics}
                      userId={personId}
                      action={
                        canAssign && data.release
                          ? (suite) => (
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  setTarget({
                                    topic:
                                      topics.find((g) => g.suites.includes(suite))?.topic ?? '',
                                    suite,
                                  })
                                }
                              >
                                <UserPlus className="size-4" /> {t('Assign')}
                              </Button>
                            )
                          : undefined
                      }
                    />
                  </div>
                )}
              </Refreshing>
            )}
          </QueryState>
        </SectionCard>

        {data && (unassigned.length > 0 || data.suitesWithoutRuns.length > 0) && (
          <SectionCard
            title={t('Not handed out yet')}
            subtitle={t('Runs without a tester, and suites that have no run in this release.')}
          >
            <ul className="flex flex-col divide-y px-5 text-sm" aria-label={t('Not handed out')}>
              {unassigned.map(({ topic, suite, run }) => (
                <li key={run.id} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="font-medium">{topic}</span>
                  <span className="text-muted-foreground">
                    {suite.suite.name} · {run.code}
                  </span>
                </li>
              ))}
              {data.suitesWithoutRuns.map((s) => (
                <li key={`s${s.id}`} className="flex flex-wrap items-center gap-2 py-2">
                  <span className="font-medium">{s.topic}</span>
                  <span className="text-muted-foreground">
                    {t('{name} · no run yet', { name: s.name })}
                  </span>
                </li>
              ))}
            </ul>
          </SectionCard>
        )}
      </div>
      {target && data?.release && (
        <AssignSuiteDialog
          projectId={projectId}
          releaseId={data.release.id}
          topic={target.topic}
          suite={target.suite}
          onClose={() => setTarget(null)}
        />
      )}
    </>
  );
}
