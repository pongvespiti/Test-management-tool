'use client';

import type { PlanStatus } from '@tmt/shared';
import { todayReleasePreset } from './release-preset';
import { PLAN_STATUS_LABELS } from '@/lib/labels';
import { Download, Play, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { usePlans } from '@/services/plans';
import { topicChoicesOf } from '@/features/topics/topic-choices';
import { useSuites } from '@/services/library';
import { DateRangeMenu, standardPresets } from '@/components/common/date-range-menu';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { PagingFooter, pageSizeOf } from '@/components/common/paging-footer';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { ViewOptionsMenu } from '@/components/common/view-options-menu';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { LoadingOverlay, SearchInput } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useHiddenColumns } from '@/hooks/use-hidden-columns';
import { useModalTarget } from '@/hooks/use-modal-target';
import { usePinnedColumns } from '@/hooks/use-pinned-columns';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useBuilds } from '@/services/builds';
import { useOptions } from '@/services/options';
import { useMembers, useReleases } from '@/services/projects';
import { fetchAllProjectRuns, useProjectRuns, useRunFacets, useRunGroups } from '@/services/runs';
import { notifyError } from '@/lib/notify';
import { saveTextFile } from '@/lib/save-file';
import { runsCsv } from './runs-csv';
import { NewRunDialog } from './new-run-dialog';
import { layoutRuns } from './run-group-layout';
import { allClosed, allOpen, RunGroupsTable, type GroupOpenState } from './run-groups-table';
import { RunRow } from './run-table-parts';
import { RUN_COLUMNS, RUN_DEFAULT_PINS, RUN_PIN_COLUMNS, RunsTable } from './runs-table';
import { useProjectRunsUrlState, type TesterPick } from './use-project-runs-url-state';

/** Hidden and pinned columns of the table (kept per browser). */
const HIDDEN_COLUMNS_KEY = 'tmt:runsHiddenColumns';
const PINNED_COLUMNS_KEY = 'tmt:runsPinnedColumns';
/** How the list is grouped (kept per browser): by Topic → Sub topic, or one flat list. */
const GROUP_BY_KEY = 'tmt:runsGroupBy';
const GROUP_BY_VALUES = ['topic', 'none'] as const;
/** Row height of the list (kept per browser). */
const DENSITY_KEY = 'tmt:runsDensity';
const DENSITY_VALUES = ['comfortable', 'compact'] as const;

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
  const url = useProjectRunsUrlState();
  const members = useMembers(projectId);
  const plans = usePlans(projectId);
  const suites = useSuites(projectId);
  const builds = useBuilds(projectId, null);
  const releases = useReleases(projectId);
  const options = useOptions();
  const columns = useHiddenColumns(HIDDEN_COLUMNS_KEY);
  const pins = usePinnedColumns(PINNED_COLUMNS_KEY, RUN_DEFAULT_PINS);
  const show = (columnId: string) => !columns.hidden.has(columnId);
  const creator = useModalTarget<true>();

  const testerIds = url.testers.flatMap((p) => (p === 'me' ? (user ? [user.id] : []) : [p]));
  const [groupBy, setGroupBy] = useStoredChoice(GROUP_BY_KEY, GROUP_BY_VALUES, 'topic');
  const grouped = groupBy === 'topic';
  const [density, setDensity] = useStoredChoice(DENSITY_KEY, DENSITY_VALUES, 'comfortable');
  const compact = density === 'compact';
  const [exporting, setExporting] = useState(false);
  const [open, setOpen] = useState<GroupOpenState>(allOpen);
  const listFilters = {
    q: url.q || undefined,
    planStatus: url.planStatus.length ? url.planStatus : undefined,
    planId: url.planIds.length ? url.planIds : undefined,
    topic: url.topic ?? undefined,
    suiteId: url.suiteIds.length ? url.suiteIds : undefined,
    testerId: testerIds.length ? testerIds : undefined,
    buildId: url.buildIds.length ? url.buildIds : undefined,
    from: url.from ?? undefined,
    to: url.to ?? undefined,
  };
  const sizes = options.data?.paging.listPageSizes ?? [];
  const pageSize = pageSizeOf(url.size, sizes, options.data?.paging.listDefaultPageSize ?? 0);
  const runs = useProjectRuns(
    projectId,
    { ...listFilters, page: url.page, pageSize, group: grouped ? 'topic' : undefined },
    { enabled: pageSize > 0 },
  );
  const facets = useRunFacets(projectId, listFilters);
  const counts = facets.data;
  const groups = useRunGroups(projectId, listFilters, { enabled: grouped });

  const [text, setText] = useState(url.q);
  const [syncedQ, setSyncedQ] = useState(url.q);
  const commitSearch = useDebouncedCallback((value: string) => url.update({ q: value }), 300);
  // Follow external changes (clear filters, back button) without eating a trailing space.
  if (syncedQ !== url.q) {
    setSyncedQ(url.q);
    if (text.trim() !== url.q) setText(url.q);
  }

  const memberName = (userId: number) =>
    (members.data ?? []).find((m) => m.user.id === userId)?.user.displayName ?? String(userId);
  const testerOptions = [
    { value: 'me', label: t('Me'), count: user ? counts?.tester[user.id] : undefined },
    ...(members.data ?? [])
      .map((m) => ({
        value: String(m.user.id),
        label: m.user.displayName,
        count: counts?.tester[m.user.id] ?? 0,
      }))
      .toSorted((a, b) => a.label.localeCompare(b.label)),
  ];
  const planOptions = (plans.data ?? []).map((p) => ({
    value: String(p.id),
    label: `${p.docNo} · ${p.title}`,
    count: counts?.plan[p.id] ?? 0,
  }));
  const topicChoices = useMemo(() => topicChoicesOf(suites.data ?? []), [suites.data]);
  const topicChoice = topicChoices.find(
    (c) => url.topic !== null && c.topic.toLowerCase() === url.topic.toLowerCase(),
  );
  const suiteChoices = (topicChoice ? [topicChoice] : topicChoices).flatMap((c) => c.suites);
  const buildOptions = (builds.data ?? []).map((b) => ({
    value: String(b.id),
    label: b.name,
    count: counts?.build[b.id] ?? 0,
  }));

  const page = runs.data;
  const items = page?.items ?? [];
  const groupData = groups.data;
  const total = page?.total ?? 0;
  const view = runs;
  const entries = grouped
    ? layoutRuns(items, groupData, (url.page - 1) * (page?.pageSize ?? 0))
    : [];
  const subTopics = groupData?.topics.flatMap((g) => g.suites).length ?? 0;
  const filtered = Boolean(
    url.q ||
    url.planIds.length ||
    url.topic ||
    url.suiteIds.length ||
    url.planStatus.length ||
    url.testers.length ||
    url.buildIds.length ||
    url.from ||
    url.to,
  );

  const labelsOf = (
    opts: { value: string; label: string }[],
    values: readonly (string | number)[],
  ) => values.map((v) => opts.find((o) => o.value === String(v))?.label ?? String(v));
  const testerLabel = (p: TesterPick) => (p === 'me' ? t('Me') : memberName(p));
  const dateRange = [url.from, url.to].map((d) => (d ? formatDate(d) : '…')).join(' – ');
  const release = todayReleasePreset(releases.data ?? []);

  const filters: FilterField[] = [
    {
      id: 'plan',
      label: 'Plan',
      chip: chipText(labelsOf(planOptions, url.planIds).map((l) => l.split(' · ')[0]!)),
      onRemove: () => url.update({ planIds: [] }),
      menu: (
        <ValueMenu
          name="Plan"
          options={planOptions}
          selected={url.planIds.map(String)}
          onChange={(v) => url.update({ planIds: v.map(Number) })}
        />
      ),
    },
    {
      id: 'topic',
      label: 'Topic',
      chip: url.topic === null ? null : (topicChoice?.topic ?? url.topic),
      onRemove: () => url.update({ topic: null, suiteIds: [] }),
      menu: (
        <ValueMenu
          name="Topic"
          single
          options={topicChoices.map((c) => ({
            value: c.topic,
            label: c.topic,
            count: counts?.topic[c.topic.toLowerCase()] ?? 0,
          }))}
          selected={topicChoice ? [topicChoice.topic] : []}
          onChange={([v]) => url.update({ topic: v ?? null, suiteIds: [] })}
        />
      ),
    },
    {
      id: 'suite',
      label: 'Sub topic',
      chip: chipText(
        url.suiteIds.map(
          (sid) =>
            topicChoices.flatMap((c) => c.suites).find((x) => x.id === sid)?.name ?? String(sid),
        ),
      ),
      onRemove: () => url.update({ suiteIds: [] }),
      menu: (
        <ValueMenu
          name="Sub topic"
          options={suiteChoices.map((x) => ({
            value: String(x.id),
            label: x.name,
            count: counts?.suite[x.id] ?? 0,
          }))}
          selected={url.suiteIds.map(String)}
          onChange={(v) => url.update({ suiteIds: v.map(Number) })}
        />
      ),
    },
    {
      id: 'status',
      label: 'Status',
      chip: chipText(url.planStatus.map((v) => PLAN_STATUS_LABELS[v])),
      onRemove: () => url.update({ planStatus: [] }),
      menu: (
        <ValueMenu
          name="Status"
          options={(options.data?.values.planStatuses ?? []).map((v) => ({
            value: v,
            label: PLAN_STATUS_LABELS[v],
            count: counts?.planStatus[v] ?? 0,
          }))}
          selected={url.planStatus}
          onChange={(v) => url.update({ planStatus: v as PlanStatus[] })}
        />
      ),
    },
    {
      id: 'tester',
      label: 'Tester',
      chip: chipText(url.testers.map(testerLabel)),
      onRemove: () => url.update({ testers: [] }),
      menu: (
        <ValueMenu
          name="Tester"
          options={testerOptions}
          selected={url.testers.map(String)}
          onChange={(v) => url.update({ testers: v.map((x) => (x === 'me' ? 'me' : Number(x))) })}
        />
      ),
    },
    {
      id: 'build',
      label: 'Build',
      chip: chipText(labelsOf(buildOptions, url.buildIds)),
      onRemove: () => url.update({ buildIds: [] }),
      menu: (
        <ValueMenu
          name="Build"
          options={buildOptions}
          selected={url.buildIds.map(String)}
          onChange={(v) => url.update({ buildIds: v.map(Number) })}
        />
      ),
    },
    {
      id: 'dates',
      label: 'Date range',
      chip: url.from || url.to ? dateRange : null,
      onRemove: () => url.update({ from: null, to: null }),
      menu: (
        <DateRangeMenu
          value={{ from: url.from, to: url.to }}
          presets={[...standardPresets(), ...(release ? [release] : [])]}
          onChange={(r) => url.update(r)}
        />
      ),
    },
  ];

  // What the empty list is filtered by, named so the reader can see which one hides every run.
  const usedFilters = [
    ...(url.q ? [`${t('Search')}: “${url.q}”`] : []),
    ...filters.filter((f) => f.chip !== null).map((f) => `${t(f.label)}: ${f.chip}`),
  ];
  function clearSearchAndFilters() {
    commitSearch.cancel();
    setText('');
    url.clear();
  }

  async function exportCsv() {
    setExporting(true);
    try {
      const all = await fetchAllProjectRuns(projectId, listFilters);
      saveTextFile(
        `test-runs-${project.name.replace(/\W+/g, '-').toLowerCase()}.csv`,
        runsCsv(all),
      );
    } catch (err) {
      notifyError(err, 'Could not export the test runs');
    } finally {
      setExporting(false);
    }
  }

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
              className="max-w-[280px] flex-[0_1_280px]"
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
          onClearAll={url.clear}
          view={
            <>
              <Button
                variant="outline"
                disabled={exporting || total === 0}
                onClick={() => void exportCsv()}
              >
                <Download />
                {t('Export CSV')}
              </Button>
              <ViewOptionsMenu
                columns={RUN_COLUMNS}
                hidden={columns.hidden}
                onToggle={columns.toggle}
                onReset={() => {
                  columns.showAll();
                  pins.reset();
                }}
                pins={{
                  columns: RUN_PIN_COLUMNS,
                  pinned: pins.pinned,
                  changed: pins.changed,
                  onToggle: pins.toggle,
                }}
                density={{ compact, onChange: (c) => setDensity(c ? 'compact' : 'comfortable') }}
              />
            </>
          }
          below={
            <div className="flex min-h-8 flex-wrap items-center gap-2">
              <p className="text-[13px] font-medium text-muted-foreground" aria-live="polite">
                {page
                  ? grouped && groupData && total > 0
                    ? t('{runs} in {groups}', {
                        runs: pluralize(total, 'test run'),
                        groups: pluralize(subTopics, 'sub topic'),
                      })
                    : pluralize(total, 'test run')
                  : ''}
              </p>
              <span className="flex-1" />
              {grouped && groupData && total > 0 && (
                <span className="flex items-center gap-1">
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs text-primary"
                    onClick={() => setOpen(allOpen)}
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
              )}
              {total > 0 && (
                <>
                  <span className="text-[13px] text-muted-foreground">{t('Group by')}</span>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={groupBy}
                    aria-label={t('Group by')}
                    onValueChange={(v) => v && setGroupBy(v === 'none' ? 'none' : 'topic')}
                  >
                    <ToggleGroupItem
                      value="topic"
                      className="min-w-fit flex-none px-3 text-xs whitespace-nowrap"
                    >
                      {t('Topic › Sub topic')}
                    </ToggleGroupItem>
                    <ToggleGroupItem
                      value="none"
                      className="min-w-fit flex-none px-3 text-xs whitespace-nowrap"
                    >
                      {t('None')}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </>
              )}
            </div>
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
                filtered ? (
                  <>
                    {t('Change the search or the filters.')}
                    {usedFilters.length > 0 && (
                      <> {t('Filtering by {list}', { list: usedFilters.join(' · ') })}</>
                    )}
                  </>
                ) : (
                  t(
                    'A test run executes one suite on one configuration. Add runs from a test plan, or here with “New test run”.',
                  )
                )
              }
              action={
                filtered ? (
                  <Button variant="outline" onClick={clearSearchAndFilters}>
                    {t('Clear filters')}
                  </Button>
                ) : (
                  newButton
                )
              }
            />
          ) : grouped ? (
            <RunGroupsTable
              projectId={projectId}
              entries={entries}
              show={show}
              pinned={pins.pinned}
              compact={compact}
              open={open}
              onOpenChange={setOpen}
            />
          ) : (
            <RunsTable show={show} pinned={pins.pinned}>
              {(cells) =>
                items.map((run) => (
                  <RunRow
                    key={run.id}
                    projectId={projectId}
                    run={run}
                    show={show}
                    pins={cells}
                    compact={compact}
                  />
                ))
              }
            </RunsTable>
          )}
        </div>
        {page && total > 0 && (
          <PagingFooter
            page={url.page}
            pageSize={page.pageSize}
            total={total}
            noun="test run"
            sizes={sizes}
            onPage={(p) => url.update({ page: p })}
            onPageSize={(size) => url.update({ size })}
          />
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
