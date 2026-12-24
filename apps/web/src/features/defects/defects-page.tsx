'use client';

import {
  NO_ASSIGNEE,
  NO_FIXING_TEAM,
  OPEN_DEFECT_STATUSES,
  type DefectListItem,
  type DefectPriority,
  type DefectSeverity,
  type DefectStatus,
} from '@tmt/shared';
import { DEFECT_PRIORITY_LABELS, DEFECT_SEVERITY_LABELS, DEFECT_STATUS_LABELS } from '@/lib/labels';
import { Bug, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Suspense, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { OfflineAlert, isWaitingForNetwork } from '@/components/common/offline-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { PagingFooter, pageSizeOf } from '@/components/common/paging-footer';
import { QuickViews } from '@/components/common/quick-views';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import type { AssigneePick, TeamPick } from '@/lib/url-lists';
import { useNow } from '@/hooks/use-now';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useBuilds } from '@/services/builds';
import { useDefectTeams } from '@/services/defect-teams';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useFormClose } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { useDefectFacets, useDefects } from '@/services/defects';
import { useOptions } from '@/services/options';
import { useIntegrationsStatus } from '@/services/integrations';
import { useMembers, useReleases } from '@/services/projects';
import { formatNumber, pluralize } from '@/lib/format';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { LoadingOverlay, SearchInput } from '@/components/common/list-controls';
import { WIDE_DIALOG } from '../runs/create-defect-dialog';
import { DefectForm } from './defect-form';
import {
  activeDefectView,
  defectQuickViews,
  statusesOfView,
  STUCK_DEFAULT_SORT,
  STUCK_VIEW,
  stuckQuickView,
} from './defect-views';
import { DefectHolders } from './defect-holders';
import { holderChips } from './defect-holders-model';
import { StuckCountLine, StuckFootnote } from './stuck-texts';
import { DefectInspector } from './defect-inspector';
import { DefectQueue } from './defect-queue';
import { PaneResizer } from '@/components/common/pane-resizer';
import { usePaneWidth, type PaneLimits } from '@/hooks/use-pane-width';
import { DefectSortMenu } from './defect-sort-menu';
import { groupQueue, selectedRow, type QueueGroupBy } from './defect-queue-model';
import { useDefectsUrlState } from './use-defects-url-state';

const OPEN_SET = [...OPEN_DEFECT_STATUSES] as DefectStatus[];

/** Width of the details pane (px): drag the handle to change; kept per browser. */
const PANE_KEY = 'tmt:defectsPaneWidth';
const PANE_LIMITS: PaneLimits = { min: 360, max: 560, initial: 420, step: 16 };
const GROUP_BY_KEY = 'tmt:defectsGroupBy';
/** The Stuck view keeps its own grouping (default Assignee) so the other views are not changed. */
const STUCK_GROUP_BY_KEY = 'tmt:defectsStuckGroupBy';
const GROUP_BY_VALUES = ['status', 'assignee', 'none'] as const;
const isGroupBy = (v: string): v is QueueGroupBy =>
  (GROUP_BY_VALUES as readonly string[]).includes(v);
/** The "open N d" badges move on once a minute. */
const CLOCK_MS = 60_000;

/** Route `/projects/[projectId]/defects`. */
export function DefectsPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <DefectsList />
    </Suspense>
  );
}

/** Defect list: URL-synced filters, paged table with Jira keys, "New defect". */
function DefectsList() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const { user } = useAuth();
  const router = useRouter();
  const url = useDefectsUrlState();
  const integrations = useIntegrationsStatus(projectId);
  const jira = integrations.data?.jira?.enabled ? integrations.data.jira : null;
  const members = useMembers(projectId);
  const releases = useReleases(projectId);
  const teams = useDefectTeams(projectId);
  const builds = useBuilds(projectId, null);
  const options = useOptions();
  const [listGroupBy, setListGroupBy] = useStoredChoice<QueueGroupBy>(
    GROUP_BY_KEY,
    GROUP_BY_VALUES,
    'status',
  );
  const [stuckGroupBy, setStuckGroupBy] = useStoredChoice<QueueGroupBy>(
    STUCK_GROUP_BY_KEY,
    GROUP_BY_VALUES,
    'assignee',
  );
  const groupBy = url.stuck ? stuckGroupBy : listGroupBy;
  const setGroupBy = url.stuck ? setStuckGroupBy : setListGroupBy;
  // The Stuck view lists the longest-waiting defect first unless a sort is picked.
  const defaultSort = url.stuck ? STUCK_DEFAULT_SORT : undefined;
  const creator = useModalTarget<'new'>();
  const creatorForm = useFormClose(creator.close);
  const [paneWidth, setPaneWidth] = usePaneWidth(PANE_KEY, PANE_LIMITS);
  const now = useNow(CLOCK_MS);
  const stuckDays = project.defectStuckDays;

  const assigneeIds = url.assignees.flatMap((p) => (p === 'me' ? (user ? [user.id] : []) : [p]));
  const listFilters = {
    q: url.q || undefined,
    status: url.status.length ? url.status : undefined,
    severity: url.severity.length ? url.severity : undefined,
    priority: url.priority.length ? url.priority : undefined,
    releaseId: url.releaseIds.length ? url.releaseIds : undefined,
    buildId: url.buildIds.length ? url.buildIds : undefined,
    assigneeId: assigneeIds.length ? assigneeIds : undefined,
    fixingTeamId: url.teamIds.length ? url.teamIds : undefined,
    stuck: url.stuck || undefined,
  };
  const sizes = options.data?.paging.listPageSizes ?? [];
  const pageSize = pageSizeOf(url.size, sizes, options.data?.paging.listDefaultPageSize ?? 0);
  const defects = useDefects(
    projectId,
    { ...listFilters, page: url.page, pageSize, sort: url.sort ?? defaultSort },
    { enabled: pageSize > 0 },
  );
  const facets = useDefectFacets(projectId, listFilters);
  const counts = facets.data;
  const openCount = useDefects(projectId, { status: OPEN_SET, pageSize: 1 });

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
  const assigneeLabel = (p: AssigneePick) =>
    p === 'me' ? t('Me') : p === NO_ASSIGNEE ? t('Unassigned') : memberName(p);
  const assigneeOptions = [
    { value: 'me', label: t('Me'), count: user ? (counts?.assignee[user.id] ?? 0) : undefined },
    ...(members.data ?? [])
      .map((m) => ({
        value: String(m.user.id),
        label: m.user.displayName,
        count: counts?.assignee[m.user.id] ?? 0,
      }))
      .toSorted((a, b) => a.label.localeCompare(b.label)),
    { value: NO_ASSIGNEE, label: t('Unassigned'), count: counts?.assignee[NO_ASSIGNEE] ?? 0 },
  ];
  const holders = holderChips(
    counts?.assignee,
    (members.data ?? []).map((m) => m.user),
  );
  const pickedHolder =
    url.assignees.length === 1 && url.assignees[0] !== 'me' ? url.assignees[0]! : null;
  const teamOptions = [
    ...(teams.data ?? []).map((team) => ({
      value: String(team.id),
      label: team.name,
      count: counts?.team[team.id] ?? 0,
    })),
    { value: NO_FIXING_TEAM, label: t('No team'), count: counts?.team[NO_FIXING_TEAM] ?? 0 },
  ];
  const teamName = (pick: TeamPick) =>
    teamOptions.find((o) => o.value === String(pick))?.label ?? String(pick);
  const releaseOptions = (releases.data ?? []).map((r) => ({
    value: String(r.id),
    label: r.name,
    count: counts?.release[r.id] ?? 0,
  }));
  const buildOptions = (builds.data ?? [])
    .filter((b) => !url.releaseIds.length || url.releaseIds.includes(b.releaseId))
    .map((b) => ({ value: String(b.id), label: b.name, count: counts?.build[b.id] ?? 0 }));

  const page = defects.data;
  // Offline, a new search never answers: say so instead of leaving the old rows as its result.
  const offline = isWaitingForNetwork(defects);
  const items = offline ? [] : (page?.items ?? []);
  const groups = groupQueue(items, options.data?.values.defectStatuses ?? [], groupBy);
  const selected = selectedRow(groups, url.selected);
  // Wide screens show the defect in the pane beside the queue; a phone opens its own page.
  const pick = (d: DefectListItem) => {
    if (window.matchMedia('(min-width: 1024px)').matches) url.update({ selected: d.id });
    else router.push(routes.defect(projectId, d.id));
  };
  const total = page?.total ?? 0;
  const filtered = Boolean(
    url.q ||
    url.status.length ||
    url.severity.length ||
    url.priority.length ||
    url.releaseIds.length ||
    url.buildIds.length ||
    url.assignees.length ||
    url.teamIds.length ||
    url.stuck,
  );
  const values = options.data?.values;
  const defectViews = options.data?.defectViews ?? [];
  const statusView = activeDefectView(defectViews, url.status);
  const activeView = activeDefectView(defectViews, url.status, url.stuck);
  const quickViews = [
    ...defectQuickViews(defectViews, counts?.status),
    stuckQuickView(stuckDays, counts?.stuck),
  ];
  const selectView = (id: string) =>
    id === STUCK_VIEW
      ? url.update({ stuck: true, status: [] })
      : url.update({ stuck: false, status: statusesOfView(defectViews, id) });
  const nameOf = (opts: { value: string; label: string }[], v: number) =>
    opts.find((o) => o.value === String(v))?.label ?? String(v);

  const filters: FilterField[] = [
    {
      id: 'status',
      label: 'Status',
      // A status set that matches a quick view shows as the pressed pill, not as a chip.
      chip:
        url.stuck || statusView === null
          ? chipText(url.status.map((v) => DEFECT_STATUS_LABELS[v]))
          : null,
      onRemove: () => url.update({ status: [] }),
      menu: (
        <ValueMenu
          name="Status"
          options={(values?.defectStatuses ?? []).map((v) => ({
            value: v,
            label: DEFECT_STATUS_LABELS[v],
            count: counts?.status[v] ?? 0,
          }))}
          selected={url.status}
          onChange={(v) => url.update({ status: v as DefectStatus[] })}
        />
      ),
    },
    {
      id: 'severity',
      label: 'Severity',
      chip: chipText(url.severity.map((v) => DEFECT_SEVERITY_LABELS[v])),
      onRemove: () => url.update({ severity: [] }),
      menu: (
        <ValueMenu
          name="Severity"
          options={(values?.defectSeverities ?? []).map((v) => ({
            value: v,
            label: DEFECT_SEVERITY_LABELS[v],
            count: counts?.severity[v] ?? 0,
          }))}
          selected={url.severity}
          onChange={(v) => url.update({ severity: v as DefectSeverity[] })}
        />
      ),
    },
    {
      id: 'priority',
      label: 'Priority',
      chip: chipText(url.priority.map((v) => DEFECT_PRIORITY_LABELS[v])),
      onRemove: () => url.update({ priority: [] }),
      menu: (
        <ValueMenu
          name="Priority"
          options={(values?.defectPriorities ?? []).map((v) => ({
            value: v,
            label: DEFECT_PRIORITY_LABELS[v],
            count: counts?.priority[v] ?? 0,
          }))}
          selected={url.priority}
          onChange={(v) => url.update({ priority: v as DefectPriority[] })}
        />
      ),
    },
    {
      id: 'release',
      label: 'Release',
      chip: chipText(url.releaseIds.map((v) => nameOf(releaseOptions, v))),
      onRemove: () => url.update({ releaseIds: [], buildIds: [] }),
      menu: (
        <ValueMenu
          name="Release"
          options={releaseOptions}
          selected={url.releaseIds.map(String)}
          onChange={(v) => url.update({ releaseIds: v.map(Number), buildIds: [] })}
        />
      ),
    },
    {
      id: 'build',
      label: 'Build',
      chip: chipText(url.buildIds.map((v) => nameOf(buildOptions, v))),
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
      id: 'assignee',
      label: 'Assignee',
      chip: chipText(url.assignees.map(assigneeLabel)),
      onRemove: () => url.update({ assignees: [] }),
      menu: (
        <ValueMenu
          name="Assignee"
          options={assigneeOptions}
          selected={url.assignees.map(String)}
          onChange={(v) =>
            url.update({
              assignees: v.map((x) => (x === 'me' || x === NO_ASSIGNEE ? x : Number(x))),
            })
          }
        />
      ),
    },
    {
      id: 'team',
      label: 'Fixing team',
      chip: chipText(url.teamIds.map(teamName)),
      onRemove: () => url.update({ teamIds: [] }),
      menu: (
        <ValueMenu
          name="Fixing team"
          options={teamOptions}
          selected={url.teamIds.map(String)}
          onChange={(v) =>
            url.update({
              teamIds: v.map((x) => (x === NO_FIXING_TEAM ? NO_FIXING_TEAM : Number(x))),
            })
          }
        />
      ),
    },
  ];

  const newButton = can('writeDefects') && (
    <Button onClick={() => creator.open('new')}>
      <Plus />

      {t('New defect')}
    </Button>
  );

  return (
    <>
      <PageHeader
        help="defects"
        title="Defects"
        subtitle={
          <>
            {project.name}
            {openCount.data && ` · ${t('{n} open', { n: formatNumber(openCount.data.total) })}`}
          </>
        }
        actions={newButton}
      />

      <div className="flex items-start">
        <Card className="min-w-0 flex-1 gap-0 py-0">
          <FilterBar
            search={
              <SearchInput
                placeholder={t('Search key, title or Jira key')}
                aria-label={t('Search defects')}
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
            quick={
              defectViews.length > 0 && (
                <QuickViews
                  label="Quick views"
                  views={quickViews}
                  active={activeView}
                  onSelect={selectView}
                />
              )
            }
            filters={filters}
            onClearAll={url.clear}
            below={
              <>
                <DefectHolders
                  chips={holders}
                  picked={pickedHolder}
                  onPick={(value) => url.update({ assignees: value === null ? [] : [value] })}
                />
                <div className="flex w-full flex-wrap items-center gap-3">
                  <p className="text-[13px] font-medium text-muted-foreground" aria-live="polite">
                    {!page || offline ? (
                      ''
                    ) : url.stuck ? (
                      <StuckCountLine count={total} days={stuckDays} />
                    ) : (
                      pluralize(total, 'defect')
                    )}
                  </p>
                  <span className="flex-1" />
                  <DefectSortMenu
                    choices={values?.defectSorts ?? []}
                    value={url.sort}
                    defaultSort={defaultSort}
                    onChange={(sort) => url.update({ sort })}
                  />
                  <span className="text-[13px] text-muted-foreground">{t('Group by')}</span>
                  <ToggleGroup
                    type="single"
                    variant="outline"
                    size="sm"
                    value={groupBy}
                    aria-label={t('Group by')}
                    onValueChange={(v) => isGroupBy(v) && setGroupBy(v)}
                  >
                    <ToggleGroupItem value="status" className="min-w-fit flex-none px-3 text-xs">
                      {t('Status')}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="assignee" className="min-w-fit flex-none px-3 text-xs">
                      {t('Assignee')}
                    </ToggleGroupItem>
                    <ToggleGroupItem value="none" className="min-w-fit flex-none px-3 text-xs">
                      {t('None')}
                    </ToggleGroupItem>
                  </ToggleGroup>
                </div>
              </>
            }
          />

          <div className="relative border-t">
            <LoadingOverlay visible={defects.isFetching && !defects.isPending && !offline} />
            {offline ? (
              <div className="p-4">
                <OfflineAlert onRetry={() => void defects.refetch()} />
              </div>
            ) : defects.isPending ? (
              <p className="p-4 text-sm text-muted-foreground">{t('Loading defects…')}</p>
            ) : defects.isError ? (
              <div className="p-4">
                <ErrorAlert error={defects.error} onRetry={() => void defects.refetch()} />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                icon={<Bug className="size-6" strokeWidth={1.6} />}
                title={filtered ? t('No defects match') : t('No defects yet')}
                description={
                  filtered
                    ? t('Change the search or the filters.')
                    : t(
                        'Defects are usually created from an NG result on the run page, or here with “New defect”.',
                      )
                }
                action={!filtered ? newButton : undefined}
              />
            ) : (
              <DefectQueue
                groups={groups}
                selectedId={selected?.id ?? null}
                clock={{ stuckDays, now }}
                onPick={pick}
              />
            )}
          </div>
          {url.stuck && <StuckFootnote days={stuckDays} />}
          {page && !offline && total > 0 && (
            <PagingFooter
              page={url.page}
              pageSize={page.pageSize}
              total={total}
              noun="defect"
              sizes={sizes}
              onPage={(p) => url.update({ page: p })}
              onPageSize={(size) => url.update({ size })}
            />
          )}
        </Card>
        <PaneResizer
          className="hidden lg:flex"
          width={paneWidth}
          limits={PANE_LIMITS}
          onChange={setPaneWidth}
        />
        <DefectInspector
          projectId={projectId}
          defectId={selected?.id ?? null}
          canEdit={can('writeDefects')}
          width={paneWidth}
        />
      </div>

      <Dialog open={creator.opened} onOpenChange={(o) => !o && creatorForm.requestClose()}>
        <DialogContent className={WIDE_DIALOG} onInteractOutside={(e) => e.preventDefault()}>
          <DialogHeader>
            <DialogTitle>{t('New defect')}</DialogTitle>
          </DialogHeader>
          {creator.target && (
            <DefectForm
              key={creator.key}
              projectId={projectId}
              defect={null}
              showExternalKey={!jira}
              open={creator.opened}
              closeRef={creatorForm.closeRef}
              onDone={(saved) => {
                creator.close();
                if (saved) router.push(routes.defect(projectId, saved.id));
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
