'use client';

import type { TeamRunDTO, TeamTopicsDTO } from '@tmt/shared';
import { ShieldAlert } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useRef, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { isReleaseGone, ReleaseGone } from '@/features/topics/release-gone';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { useTeamLoad, useTeamTopics } from '@/services/team';
import { AssignRunDialog } from './assign-run-dialog';
import { ListEmpty } from './list-empty';
import { ListFooter } from './list-footer';
import { LoadTable } from './load-table';
import { PeoplePanel } from './people-panel';
import { ReleaseButtons } from './release-buttons';
import { SkeletonRows } from './run-list';
import { TeamBar } from './team-bar';
import { TOUCH } from './team-grid';
import { TeamList } from './team-list';
import {
  isNarrowed,
  parseTeamUrl,
  teamQueryFilters,
  withTeamChoices,
  type TeamChoices,
} from './team-url';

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
          action={
            <Button asChild className={TOUCH}>
              <Link href={routes.myWork(projectId)}>{t('Go to My work')}</Link>
            </Button>
          }
        />
      </>
    );
  }
  return <Team projectId={projectId} projectName={project.name} />;
}

/** "70 more runs are in 1.1.6 · Show all releases". */
function Outside({ data, onShowAll }: { data: TeamTopicsDTO; onShowAll: () => void }) {
  const t = useT();
  if (data.outside.runs === 0) return null;
  const inReleases = data.outside.releases.map((r) => r.name);
  const withoutRelease = typeof data.release === 'number' && data.runsWithoutRelease > 0;
  const names = [...inReleases, ...(withoutRelease ? [t('No release')] : [])].join(', ');
  return (
    <p className="flex flex-wrap items-center gap-x-2 px-4 pb-2 text-[13px] text-muted-foreground">
      <span>
        {t('{count} more runs are in {names}', {
          count: formatNumber(data.outside.runs),
          names,
        })}
      </span>
      <Button variant="link" size="sm" className={`h-auto p-0 ${TOUCH}`} onClick={onShowAll}>
        {t('Show all releases')}
      </Button>
    </p>
  );
}

function Team({ projectId, projectName }: { projectId: number; projectName: string }) {
  const t = useT();
  const { can } = useProject();
  const [params, setParams] = useUrlSearchParams();
  const choices = parseTeamUrl(params);
  const filters = teamQueryFilters(choices);
  const narrowed = isNarrowed(choices);
  const query = useTeamTopics(projectId, filters);
  // What the menus offer does not depend on the filters in use.
  const base = useTeamTopics(projectId, { release: choices.release });
  const load = useTeamLoad(projectId, choices.release);
  const [target, setTarget] = useState<TeamRunDTO | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const data = query.data;
  const current = data?.release ?? load.data?.release ?? choices.release;

  const change = useCallback(
    (next: Partial<TeamChoices>) => setParams((prev) => withTeamChoices(prev, next)),
    [setParams],
  );
  const pickPerson = (person: number | undefined) =>
    change({ person, ...(person && choices.view === 'noTester' && { view: 'all' as const }) });

  const closeDialog = () => {
    setTarget(null);
    // The row of the run, and its button, may have left the list with the new tester.
    window.setTimeout(() => {
      if (document.activeElement === document.body) listRef.current?.focus();
    });
  };

  if (isReleaseGone(query.error) || isReleaseGone(load.error)) {
    return (
      <>
        <PageHeader help="team" eyebrow={projectName} title="Team" />
        <ReleaseGone onShowCurrent={() => change({ release: undefined })} />
      </>
    );
  }

  return (
    <>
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
      <div className="rounded-xl border bg-card shadow-card">
        <TeamBar
          choices={choices}
          base={base.data}
          people={load.data?.rows ?? []}
          viewCounts={data?.viewCounts}
          onChange={change}
        />
        {data && <Outside data={data} onShowAll={() => change({ release: 'all' })} />}
        <div className="grid xl:grid-cols-[minmax(0,1fr)_340px]">
          <div
            ref={listRef}
            tabIndex={-1}
            role="region"
            aria-label={t('Topics')}
            className="@container min-w-0 scroll-mt-20 outline-none"
          >
            {query.isPending ? (
              <SkeletonRows count={6} label={t('Loading the topics')} />
            ) : query.isError ? (
              <div className="p-3">
                <ErrorAlert
                  title="Could not load the topics"
                  error={query.error}
                  onRetry={() => void query.refetch()}
                />
              </div>
            ) : data!.topics.length === 0 ? (
              <ListEmpty
                projectId={projectId}
                data={data!}
                choices={choices}
                onChange={change}
              />
            ) : (
              <TeamList
                projectId={projectId}
                release={choices.release}
                filters={filters}
                narrowed={narrowed}
                data={data!}
                stale={query.isPlaceholderData}
                onAssign={can('assignTopics') ? setTarget : undefined}
              />
            )}
            {data && <ListFooter projectId={projectId} data={data} />}
          </div>
          <aside
            aria-label={t('Load per person')}
            className="min-w-0 border-t xl:sticky xl:top-[61px] xl:max-h-[calc(100dvh-61px)] xl:self-start xl:overflow-y-auto xl:border-t-0 xl:border-l"
          >
            {load.isPending ? (
              <SkeletonRows count={6} label={t('Loading the load per person')} />
            ) : load.isError ? (
              <div className="p-3">
                <ErrorAlert
                  title="Could not load the load per person"
                  error={load.error}
                  onRetry={() => void load.refetch()}
                />
              </div>
            ) : (
              <PeoplePanel
                projectId={projectId}
                data={load.data}
                choice={load.data.release}
                person={choices.person}
                noTesterView={choices.view === 'noTester'}
                onPerson={pickPerson}
                onNoTester={() =>
                  change({
                    person: undefined,
                    view: choices.view === 'noTester' ? 'all' : 'noTester',
                  })
                }
              />
            )}
          </aside>
        </div>
        {load.data && (
          <LoadTable
            projectId={projectId}
            rows={load.data.rows}
            total={load.data.total}
            releaseId={typeof load.data.release === 'number' ? load.data.release : null}
            person={choices.person}
            onPerson={pickPerson}
          />
        )}
      </div>
      {target && <AssignRunDialog projectId={projectId} run={target} onClose={closeDialog} />}
    </>
  );
}
