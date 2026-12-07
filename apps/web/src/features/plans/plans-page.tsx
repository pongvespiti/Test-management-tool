'use client';

import { PLAN_STATUSES, type PlanDTO, type PlanStatus } from '@tmt/shared';
import { ClipboardList, FunnelX, Plus } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState, Spinner } from '@/components/common/error-alert';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { GroupByMenu } from '@/components/common/group-by-menu';
import { SearchInput, SegmentedControl } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { ValueMenu } from '@/components/common/value-menu';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Refreshing } from '@/features/reports/report-ui';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useStoredChoice } from '@/hooks/use-stored-choice';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { pluralize } from '@/lib/format';
import { toId } from '@/lib/forms';
import { translateNow, useT } from '@/lib/i18n';
import { PLAN_STATUS_LABELS } from '@/lib/labels';
import { routes } from '@/lib/routes';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useDeletePlan, usePlans } from '@/services/plans';
import { useReleases } from '@/services/projects';
import { ExportDialog } from './export-dialog';
import { NewPlanDialog, PlanFormDialog } from './plan-form';
import {
  countByRelease,
  groupPlansByRelease,
  PLAN_GROUPING_VALUES,
  PLAN_GROUPINGS,
  plansOfRelease,
} from './plan-list-model';
import { PlanListTable } from './plan-list-table';
import type { PlanRowActions } from './plan-row-menu';
import { oneOf, planMatches } from './plan-utils';

const GROUP_BY_KEY = 'tmt:plansGroupBy';

/** Test plans of the project (board 4A): grouped by release, search / status / release in the URL. */
export function PlansPage() {
  return (
    <Suspense
      fallback={
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      }
    >
      <PlansList />
    </Suspense>
  );
}

function PlansList() {
  const t = useT();
  const { project, projectId, can } = useProject();
  const router = useRouter();
  const [params, setParams] = useUrlSearchParams();
  const releaseId = toId(params.get('release'));
  const status = oneOf(PLAN_STATUSES, params.get('status'));
  const q = params.get('q') ?? '';
  const plans = usePlans(projectId);
  const releases = useReleases(projectId);
  const [groupBy, setGroupBy] = useStoredChoice(GROUP_BY_KEY, PLAN_GROUPING_VALUES, 'release');
  const creator = useModalTarget<true>();
  const duplicator = useModalTarget<PlanDTO>();
  const exporter = useModalTarget<PlanDTO>();
  const remove = useDeletePlan(projectId);
  const canWrite = can('writePlans');

  const setParam = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      return next;
    });

  // Search filters instantly; the URL follows after a short pause.
  const [text, setText] = useState(q);
  const [syncedQ, setSyncedQ] = useState(q);
  if (q !== syncedQ) {
    // The URL changed (our own commit, the back button or a link): show its text.
    setSyncedQ(q);
    if (text.trim() !== q) setText(q);
  }
  const commitText = useDebouncedCallback((value: string) => setParam('q', value.trim()), 300);

  const all = useMemo(() => plans.data ?? [], [plans.data]);
  const needle = text.trim().toLowerCase();
  const byText = useMemo(() => all.filter((p) => planMatches(p, needle)), [all, needle]);
  const releaseCounts = useMemo(
    () => countByRelease(status ? byText.filter((p) => p.status === status) : byText),
    [byText, status],
  );
  const visible = useMemo(() => {
    const inRelease = plansOfRelease(byText, releaseId);
    return status ? inRelease.filter((p) => p.status === status) : inRelease;
  }, [byText, releaseId, status]);
  const groups = useMemo(
    () =>
      groupBy === 'release'
        ? groupPlansByRelease(visible, releases.data ?? [])
        : [{ key: 'all', release: null, plans: visible }],
    [groupBy, visible, releases.data],
  );
  const inProgress = all.filter((p) => p.status === 'in_progress').length;
  const filtering = needle !== '' || status !== null || releaseId !== null;
  const releaseName = releases.data?.find((r) => r.id === releaseId)?.name ?? null;

  const clearFilters = () => {
    commitText.cancel();
    setText('');
    setParams(() => new URLSearchParams());
  };

  const filters: FilterField[] = [
    {
      id: 'release',
      label: 'Release',
      chip: releaseId === null ? null : (releaseName ?? String(releaseId)),
      onRemove: () => setParam('release', null),
      menu: (
        <ValueMenu
          name="Release"
          single
          options={(releases.data ?? []).map((r) => ({
            value: String(r.id),
            label: r.name,
            count: releaseCounts[String(r.id)] ?? 0,
          }))}
          selected={releaseId === null ? [] : [String(releaseId)]}
          onChange={([v]) => setParam('release', v ?? null)}
        />
      ),
    },
  ];

  const actions: PlanRowActions = {
    onExport: (plan) => exporter.open(plan),
    onDuplicate: (plan) => duplicator.open(plan),
    onDelete: (plan) =>
      confirmDelete(`test plan ${plan.docNo}`, async () => {
        try {
          await remove.mutateAsync(plan.id);
          notifySuccess(translateNow('Test plan {docNo} deleted.', { docNo: plan.docNo }));
        } catch (err) {
          notifyError(err, 'Could not delete the test plan');
        }
      }),
  };

  const newButton = canWrite && (
    <Button onClick={() => creator.open(true)}>
      <Plus />
      {t('New test plan')}
    </Button>
  );

  return (
    <>
      <PageHeader
        help="plans"
        title="Test plans"
        subtitle={project.name}
        meta={inProgress > 0 ? t('{count} in progress', { count: inProgress }) : undefined}
        actions={newButton}
      />

      <Card className="gap-0 overflow-hidden py-0">
        <FilterBar
          search={
            <SearchInput
              aria-label={t('Search test plans')}
              placeholder={t('Search doc no., title or run code')}
              value={text}
              count={plans.data ? pluralize(visible.length, 'plan') : undefined}
              onValueChange={(v) => {
                setText(v);
                commitText.run(v);
              }}
              onClear={() => {
                commitText.cancel();
                setText('');
                setParam('q', null);
              }}
              className="max-w-[420px] min-w-0 flex-[1_1_300px]"
            />
          }
          quick={
            <SegmentedControl<'all' | PlanStatus>
              aria-label={t('Filter by status')}
              value={status ?? 'all'}
              onChange={(v) => setParam('status', v === 'all' ? null : v)}
              options={[
                { value: 'all', label: t('All') },
                ...PLAN_STATUSES.map((s) => ({ value: s, label: PLAN_STATUS_LABELS[s] })),
              ]}
            />
          }
          filters={filters}
          onClearAll={clearFilters}
          view={<GroupByMenu choices={PLAN_GROUPINGS} value={groupBy} onChange={setGroupBy} />}
        />
        <div className="border-t">
          <QueryState query={plans}>
            {all.length === 0 ? (
              <EmptyState
                icon={<ClipboardList className="size-6" strokeWidth={1.6} />}
                title={t('No test plans yet')}
                description={t(
                  'A test plan carries the Doc No., purpose, test method and judgement criteria of one test report. Add a run for each configuration you test.',
                )}
                action={newButton}
              />
            ) : visible.length === 0 ? (
              <EmptyState
                compact
                icon={<FunnelX className="size-6" strokeWidth={1.6} />}
                title={filtering ? t('No test plans match your filters') : t('No test plans')}
                action={
                  filtering ? (
                    <Button variant="outline" onClick={clearFilters}>
                      {t('Clear filters')}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <Refreshing active={plans.isPlaceholderData}>
                <PlanListTable groups={groups} grouped={groupBy === 'release'} actions={actions} />
              </Refreshing>
            )}
          </QueryState>
        </div>
      </Card>

      <NewPlanDialog
        open={creator.opened}
        formKey={creator.key}
        onClose={creator.close}
        releaseId={releaseId}
      />
      <PlanFormDialog
        open={duplicator.opened}
        formKey={duplicator.key}
        plan={null}
        copyFrom={duplicator.target}
        onClose={duplicator.close}
        onSaved={(saved) => router.push(routes.plan(projectId, saved.id))}
      />
      {exporter.target && (
        <ExportDialog
          plan={exporter.target}
          open={exporter.opened}
          formKey={exporter.key}
          onClose={exporter.close}
        />
      )}
    </>
  );
}
