'use client';

import { PLAN_STATUSES, type PlanStatus } from '@tmt/shared';
import { PLAN_STATUS_LABELS } from '@/lib/labels';
import { Play, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Suspense, useId, useMemo, useState } from 'react';
import { usePlans } from '@/services/plans';
import { TopicSuiteFilter } from '@/features/topics/topic-suite-filter';
import { topicChoicesOf } from '@/features/topics/topic-choices';
import { useSuites } from '@/services/library';
import { BuildSelect } from '@/components/common/build-select';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { FilterBar, type FilterDef } from '@/components/common/filter-bar';
import { ViewOptionsMenu, type ViewColumn } from '@/components/common/view-options-menu';
import { DateInput } from '@/components/common/date-input';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { LoadingOverlay, PagePagination, SearchInput } from '@/components/common/list-controls';
import { MultiSelect } from '@/components/common/multi-select';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Table, TableBody } from '@/components/ui/table';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useBuilds } from '@/services/builds';
import { useMembers } from '@/services/projects';
import { useProjectRuns, useRunGroups } from '@/services/runs';
import { NewRunDialog } from './new-run-dialog';
import { allClosed, allOpen, RunGroupsTable, type GroupOpenState } from './run-groups-table';
import { RunRow, RunsTableHead } from './run-table-parts';
import { useProjectRunsUrlState } from './use-project-runs-url-state';

const STATUS_OPTIONS = PLAN_STATUSES.map((s) => ({ value: s, label: PLAN_STATUS_LABELS[s] }));

/** Columns of the table; the first always stays. The hidden ones are kept per browser. */
const COLUMNS: readonly ViewColumn[] = [
  { id: 'test', label: 'Test ID', locked: true },
  { id: 'plan', label: 'Plan' },
  { id: 'tester', label: 'Tester · date' },
  { id: 'results', label: 'Results' },
  { id: 'passRate', label: 'Pass rate' },
  { id: 'judgement', label: 'Judgement' },
];
const HIDDEN_COLUMNS_KEY = 'tmt:runsHiddenColumns';
/** How the list is grouped (kept per browser): by Topic → Sub topic, or one flat list. */
const GROUP_BY_KEY = 'tmt:runsGroupBy';
const GROUP_BY_VALUES = ['topic', 'none'] as const;
const GROUP_BY_OPTIONS = [
  { value: 'topic', label: 'Topic → Sub topic' },
  { value: 'none', label: 'No grouping' },
];

/** Route `/projects/[projectId]/runs`. */
export function ProjectRunsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <ProjectRuns />
    </Suspense>
  );
}

/**
 * Every test run of the project, whichever plan it belongs to: URL-synced filters, paged table
 * with the results of each run and links to the run and to its plan. A run is still created under
 * a plan, so "New test run" asks for the plan first.
 */
function ProjectRuns() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const { user } = useAuth();
  const router = useRouter();
  const id = useId();
  const url = useProjectRunsUrlState();
  const members = useMembers(projectId);
  const plans = usePlans(projectId);
  const suites = useSuites(projectId);
  const builds = useBuilds(projectId, null);
  const columns = useHiddenColumns(HIDDEN_COLUMNS_KEY);
  const show = (columnId: string) => !columns.hidden.has(columnId);
  const creator = useModalTarget<true>();

  const testerId = url.tester === 'me' ? user?.id : (url.tester ?? undefined);
  const [groupBy, setGroupBy] = useStoredChoice(GROUP_BY_KEY, GROUP_BY_VALUES, 'topic');
  const grouped = groupBy === 'topic';
  const [open, setOpen] = useState<GroupOpenState>({
    closedTopics: new Set(),
    openSuites: new Set(),
  });
  const listFilters = {
    q: url.q || undefined,
    planStatus: url.planStatus.length ? url.planStatus : undefined,
    planId: url.planId ?? undefined,
    topic: url.topic ?? undefined,
    suiteId: url.suiteId ?? undefined,
    testerId,
    buildId: url.buildId ?? undefined,
    from: url.from ?? undefined,
    to: url.to ?? undefined,
  };
  const runs = useProjectRuns(projectId, { ...listFilters, page: url.page }, { enabled: !grouped });
  const groups = useRunGroups(projectId, listFilters, { enabled: grouped });

  const [text, setText] = useState(url.q);
  const [syncedQ, setSyncedQ] = useState(url.q);
  const commitSearch = useDebouncedCallback((value: string) => url.update({ q: value }), 300);
  // Follow external changes (clear filters, back button) without eating a trailing space.
  if (syncedQ !== url.q) {
    setSyncedQ(url.q);
    if (text.trim() !== url.q) setText(url.q);
  }

  const testerOptions = useMemo(
    () => [
      { value: 'me', label: 'Assigned to me' },
      ...(members.data ?? [])
        .map((m) => ({ value: String(m.user.id), label: m.user.displayName }))
        .toSorted((a, b) => a.label.localeCompare(b.label)),
    ],
    [members.data],
  );

  const planOptions = useMemo(
    () =>
      (plans.data ?? []).map((p) => ({ value: String(p.id), label: `${p.docNo} · ${p.title}` })),
    [plans.data],
  );

  const topicChoices = useMemo(() => topicChoicesOf(suites.data ?? []), [suites.data]);

  const page = runs.data;
  const items = page?.items ?? [];
  const groupData = groups.data;
  const total = (grouped ? groupData?.total : page?.total) ?? 0;
  const pages = grouped ? 1 : Math.max(1, Math.ceil(total / (page?.pageSize ?? 1)));
  // Whichever view is on: the query that fills the table.
  const view = grouped ? groups : runs;
  const filtered = Boolean(
    url.q ||
    url.planId ||
    url.topic ||
    url.suiteId ||
    url.planStatus.length ||
    url.tester ||
    url.buildId ||
    url.from ||
    url.to,
  );

  const planLabel = planOptions.find((o) => o.value === String(url.planId))?.label;
  const topicChoice = topicChoices.find(
    (c) => url.topic !== null && c.topic.toLowerCase() === url.topic.toLowerCase(),
  );
  const suiteName = topicChoices.flatMap((c) => c.suites).find((x) => x.id === url.suiteId)?.name;
  const testerName =
    url.tester === null ? null : testerOptions.find((o) => o.value === String(url.tester))?.label;
  const buildName = builds.data?.find((b) => b.id === url.buildId)?.name;
  const dateRange = [url.from, url.to].map((d) => (d ? formatDate(d) : '…')).join(' – ');

  const filters: FilterDef[] = [
    {
      id: 'plan',
      label: 'Plan',
      wide: true,
      chip: url.planId === null ? null : (planLabel?.split(' · ')[0] ?? String(url.planId)),
      onRemove: () => url.update({ planId: null }),
      control: (
        <ComboboxSelect
          aria-label={t('Filter by plan')}
          placeholder={t('All plans')}
          clearLabel={t('All plans')}
          options={planOptions}
          value={url.planId === null ? null : String(url.planId)}
          onChange={(v) => url.update({ planId: v ? Number(v) : null })}
          className="w-full"
        />
      ),
    },
    {
      id: 'topic',
      label: 'Topic',
      chip: url.topic === null ? null : (topicChoice?.topic ?? url.topic),
      onRemove: () => url.update({ topic: null, suiteId: null }),
      wide: true,
      control: (
        <div className="grid gap-2 sm:grid-cols-2">
          <TopicSuiteFilter
            choices={topicChoices}
            value={{ topic: url.topic, suiteId: url.suiteId }}
            onChange={(next) => url.update(next)}
            className="w-full"
          />
        </div>
      ),
    },
    {
      id: 'suite',
      label: 'Sub topic',
      chip: url.suiteId === null ? null : (suiteName ?? String(url.suiteId)),
      onRemove: () => url.update({ suiteId: null }),
    },
    {
      id: 'status',
      label: 'Plan status',
      chip: url.planStatus.length
        ? url.planStatus.map((v) => PLAN_STATUS_LABELS[v]).join(', ')
        : null,
      onRemove: () => url.update({ planStatus: [] }),
      control: (
        <MultiSelect
          aria-label={t('Filter by plan status')}
          placeholder={t('All plan statuses')}
          searchable={false}
          options={STATUS_OPTIONS}
          value={url.planStatus}
          onChange={(v) => url.update({ planStatus: v as PlanStatus[] })}
          className="w-full"
        />
      ),
    },
    {
      id: 'tester',
      label: 'Tester',
      chip: url.tester === null ? null : (testerName ?? String(url.tester)),
      onRemove: () => url.update({ tester: null }),
      control: (
        <ComboboxSelect
          aria-label={t('Filter by tester')}
          placeholder={t('Any tester')}
          clearLabel={t('Any tester')}
          options={testerOptions}
          value={url.tester === null ? null : String(url.tester)}
          onChange={(v) => url.update({ tester: v === 'me' ? 'me' : v ? Number(v) : null })}
          className="w-full"
        />
      ),
    },
    {
      id: 'build',
      label: 'Build',
      chip: url.buildId === null ? null : (buildName ?? String(url.buildId)),
      onRemove: () => url.update({ buildId: null }),
      control: (
        <BuildSelect
          id={`${id}-build`}
          aria-label={t('Filter by build')}
          projectId={projectId}
          releaseId={null}
          placeholder={t('All builds')}
          value={url.buildId}
          onChange={(buildId) => url.update({ buildId })}
        />
      ),
    },
    {
      id: 'dates',
      label: 'Test date',
      chip: url.from || url.to ? dateRange : null,
      onRemove: () => url.update({ from: null, to: null }),
      control: (
        <div className="grid gap-2 sm:grid-cols-2">
          <div>
            <label htmlFor={`${id}-from`} className="sr-only">
              {t('From date')}
            </label>
            <DateInput
              id={`${id}-from`}
              clearable
              placeholder={t('From date')}
              value={url.from}
              onChange={(from) => url.update({ from })}
            />
          </div>
          <div>
            <label htmlFor={`${id}-to`} className="sr-only">
              {t('To date')}
            </label>
            <DateInput
              id={`${id}-to`}
              clearable
              placeholder={t('To date')}
              value={url.to}
              onChange={(to) => url.update({ to })}
            />
          </div>
        </div>
      ),
    },
  ];

  const newButton = can('writePlans') && (
    <Button onClick={() => creator.open(true)}>
      <Plus />

      {t('New test run')}
    </Button>
  );

  return (
    <>
      <PageHeader help="runs" title="Test runs" subtitle={project.name} actions={newButton} />

      <Card className="gap-0 py-0">
        <FilterBar
          search={
            <SearchInput
              placeholder={t('Search run, scenario, plan or suite')}
              aria-label={t('Search test runs')}
              className="max-w-[320px] flex-[1_1_240px]"
              value={text}
              onValueChange={(value) => {
                setText(value);
                commitSearch.run(value);
              }}
              onClear={() => {
                commitSearch.cancel();
                setText('');
                url.update({ q: '' });
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter') return;
                commitSearch.cancel();
                url.update({ q: text });
              }}
            />
          }
          filters={filters}
          onClear={url.clear}
          count={
            (grouped ? groupData : page)
              ? grouped && groupData
                ? t('{runs} in {topics}', {
                    runs: pluralize(total, 'test run'),
                    topics: pluralize(groupData.topics.length, 'topic'),
                  })
                : pluralize(total, 'test run')
              : ''
          }
          actions={
            grouped && groupData ? (
              <span className="flex items-center gap-1">
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-primary"
                  onClick={() => setOpen(allOpen(groupData))}
                >
                  {t('Expand all')}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 px-2 text-xs text-primary"
                  onClick={() => setOpen(allClosed(groupData))}
                >
                  {t('Collapse all')}
                </Button>
              </span>
            ) : undefined
          }
          viewOptions={
            <ViewOptionsMenu
              columns={COLUMNS}
              hidden={columns.hidden}
              onToggle={columns.toggle}
              onReset={columns.showAll}
              grouping={{
                value: groupBy,
                options: GROUP_BY_OPTIONS,
                onChange: (v) => setGroupBy(v === 'none' ? 'none' : 'topic'),
              }}
            />
          }
        />

        <div className="relative border-t">
          <LoadingOverlay visible={view.isFetching && !view.isPending} />
          {view.isPending ? (
            <p className="p-4 text-sm text-muted-foreground">{t('Loading test runs…')}</p>
          ) : view.isError ? (
            <div className="p-4">
              <ErrorAlert error={view.error} onRetry={() => void view.refetch()} />
            </div>
          ) : total === 0 ? (
            <EmptyState
              icon={<Play className="size-6" strokeWidth={1.6} />}
              title={filtered ? t('No test runs match') : t('No test runs yet')}
              description={
                filtered
                  ? t('Change the search or the filters.')
                  : t(
                      'A test run executes one suite on one configuration. Add runs from a test plan, or here with “New test run”.',
                    )
              }
              action={!filtered ? newButton : undefined}
            />
          ) : grouped && groupData ? (
            <RunGroupsTable
              projectId={projectId}
              groups={groupData}
              params={listFilters}
              show={show}
              open={open}
              onOpenChange={setOpen}
            />
          ) : (
            <Table className="min-w-[1040px]">
              <RunsTableHead show={show} />
              <TableBody>
                {items.map((run) => (
                  <RunRow key={run.id} projectId={projectId} run={run} show={show} />
                ))}
              </TableBody>
            </Table>
          )}
        </div>
        {pages > 1 && (
          <div className="border-t p-4">
            <PagePagination
              page={Math.min(url.page, pages)}
              pages={pages}
              onChange={(p) => url.update({ page: p })}
            />
          </div>
        )}
      </Card>

      <NewRunDialog
        open={creator.opened}
        onClose={creator.close}
        onCreated={(run) => router.push(routes.run(projectId, run.id))}
      />
    </>
  );
}
