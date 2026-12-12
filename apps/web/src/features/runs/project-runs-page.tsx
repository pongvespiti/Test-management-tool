'use client';

import { formatPercent, PLAN_STATUSES, passRateOf, type PlanStatus } from '@tmt/shared';
import { PLAN_STATUS_LABELS } from '@/lib/labels';
import { Play, Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Suspense, useId, useMemo, useState } from 'react';
import { usePlans } from '@/services/plans';
import { TopicSuiteFilter } from '@/features/topics/topic-suite-filter';
import { topicChoicesOf } from '@/features/topics/topic-choices';
import { useSuites } from '@/services/library';
import { BuildSelect } from '@/components/common/build-select';
import { ComboboxSelect } from '@/components/common/combobox-select';
import { DateInput } from '@/components/common/date-input';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { JudgementBadge } from '@/components/common/badges';
import { LoadingOverlay, PagePagination, SearchInput } from '@/components/common/list-controls';
import { MultiSelect } from '@/components/common/multi-select';
import { PageHeader } from '@/components/common/page-header';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { PlanStatusPill } from '@/features/plans/plan-status-pill';
import { useDebouncedCallback } from '@/hooks/use-debounce';
import { useModalTarget } from '@/hooks/use-modal-target';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAuth } from '@/providers/auth-provider';
import { useProject } from '@/providers/project-provider';
import { useMembers } from '@/services/projects';
import { useProjectRuns } from '@/services/runs';
import { runDue } from './due';
import { NewRunDialog } from './new-run-dialog';
import { useProjectRunsUrlState } from './use-project-runs-url-state';

const STATUS_OPTIONS = PLAN_STATUSES.map((s) => ({ value: s, label: PLAN_STATUS_LABELS[s] }));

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
  const creator = useModalTarget<true>();

  const testerId = url.tester === 'me' ? user?.id : (url.tester ?? undefined);
  const runs = useProjectRuns(projectId, {
    q: url.q || undefined,
    planStatus: url.planStatus.length ? url.planStatus : undefined,
    planId: url.planId ?? undefined,
    topic: url.topic ?? undefined,
    suiteId: url.suiteId ?? undefined,
    testerId,
    buildId: url.buildId ?? undefined,
    from: url.from ?? undefined,
    to: url.to ?? undefined,
    page: url.page,
  });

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
  const total = page?.total ?? 0;
  const pages = Math.max(1, Math.ceil(total / (page?.pageSize ?? 1)));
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
        <div className="flex flex-col gap-3 p-4 pb-3">
          <div className="flex flex-wrap items-end gap-3">
            <SearchInput
              placeholder={t('Search run, scenario, plan or suite')}
              aria-label={t('Search test runs')}
              className="max-w-[280px] flex-[1_1_240px]"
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
            <ComboboxSelect
              aria-label={t('Filter by plan')}
              placeholder={t('All plans')}
              clearLabel={t('All plans')}
              options={planOptions}
              value={url.planId === null ? null : String(url.planId)}
              onChange={(v) => url.update({ planId: v ? Number(v) : null })}
              className="w-[260px]"
            />
            <TopicSuiteFilter
              choices={topicChoices}
              value={{ topic: url.topic, suiteId: url.suiteId }}
              onChange={(next) => url.update(next)}
              className="w-[200px]"
            />
            <MultiSelect
              aria-label={t('Filter by plan status')}
              placeholder={t('All plan statuses')}
              searchable={false}
              options={STATUS_OPTIONS}
              value={url.planStatus}
              onChange={(v) => url.update({ planStatus: v as PlanStatus[] })}
              className="w-[210px]"
            />
            <ComboboxSelect
              aria-label={t('Filter by tester')}
              placeholder={t('Any tester')}
              clearLabel={t('Any tester')}
              options={testerOptions}
              value={url.tester === null ? null : String(url.tester)}
              onChange={(v) => url.update({ tester: v === 'me' ? 'me' : v ? Number(v) : null })}
              className="w-[190px]"
            />
            <div className="w-[190px]">
              <label htmlFor={`${id}-build`} className="sr-only">
                {t('Filter by build')}
              </label>
              <BuildSelect
                id={`${id}-build`}
                projectId={projectId}
                releaseId={null}
                placeholder={t('All builds')}
                value={url.buildId}
                onChange={(buildId) => url.update({ buildId })}
              />
            </div>
            <div className="w-[170px]">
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
            <div className="w-[170px]">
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
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              {filtered && (
                <Button size="sm" variant="ghost" className="h-7 px-2 text-xs" onClick={url.clear}>
                  {t('Clear filters')}
                </Button>
              )}
            </div>
            <p className="text-sm text-muted-foreground" aria-live="polite">
              {page ? pluralize(total, 'test run') : ''}
            </p>
          </div>
        </div>

        <div className="relative border-t">
          <LoadingOverlay visible={runs.isFetching && !runs.isPending} />
          {runs.isPending ? (
            <p className="p-4 text-sm text-muted-foreground">{t('Loading test runs…')}</p>
          ) : runs.isError ? (
            <div className="p-4">
              <ErrorAlert error={runs.error} onRetry={() => void runs.refetch()} />
            </div>
          ) : items.length === 0 ? (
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
          ) : (
            <Table className="min-w-[1040px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">{t('Test ID')}</TableHead>
                  <TableHead>{t('Plan')}</TableHead>
                  <TableHead>{t('Tester · date')}</TableHead>
                  <TableHead className="min-w-[190px]">{t('Results')}</TableHead>
                  <TableHead className="text-right">{t('Pass rate')}</TableHead>
                  <TableHead className="pr-5">{t('Judgement')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {items.map((run) => {
                  const to = routes.run(projectId, run.id);
                  const due = runDue(run);
                  return (
                    <TableRow
                      key={run.id}
                      className="cursor-pointer"
                      onClick={() => router.push(to)}
                    >
                      <TableCell className="max-w-[240px] py-3 pl-5 align-top whitespace-normal">
                        <Link
                          href={to}
                          onClick={(e) => e.stopPropagation()}
                          className="font-mono text-sm font-semibold text-primary hover:underline"
                        >
                          {run.code}
                        </Link>
                        <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">
                          {run.suite.name}
                          {run.scenario && ` · ${run.scenario}`}
                        </p>
                        {run.build && (
                          <p className="text-xs text-muted-foreground">
                            {t('Build')}{' '}
                            <span className="font-mono font-semibold text-foreground">
                              {run.build.name}
                            </span>
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="max-w-[260px] py-3 align-top whitespace-normal">
                        <Link
                          href={routes.plan(projectId, run.planId)}
                          onClick={(e) => e.stopPropagation()}
                          className="text-sm font-semibold hover:underline"
                        >
                          {run.planDocNo}
                        </Link>
                        <p className="line-clamp-1 text-xs text-muted-foreground">
                          {run.planTitle}
                        </p>
                        <div className="mt-1">
                          <PlanStatusPill status={run.planStatus} />
                        </div>
                      </TableCell>
                      <TableCell className="py-3 align-top whitespace-nowrap">
                        <p className="text-sm">{run.tester?.displayName ?? '—'}</p>
                        <p className="text-xs text-muted-foreground">
                          {run.testedDate ? formatDate(run.testedDate) : t('No date')}
                        </p>
                        {due && (
                          <p
                            className={
                              due.overdue
                                ? 'text-xs font-medium text-destructive'
                                : 'text-xs text-muted-foreground'
                            }
                          >
                            {t('Due')} {formatDate(due.date)}
                            {due.overdue && ` · ${t('overdue')}`}
                          </p>
                        )}
                      </TableCell>
                      <TableCell className="min-w-[190px] py-3 align-top">
                        <StackedProgress counts={run.counts} showSummary />
                      </TableCell>
                      <TableCell className="py-3 text-right align-top text-sm font-semibold">
                        {formatPercent(passRateOf(run.counts), 1)}
                      </TableCell>
                      <TableCell className="py-3 pr-5 align-top">
                        <JudgementBadge judgement={run.judgement} />
                      </TableCell>
                    </TableRow>
                  );
                })}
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
