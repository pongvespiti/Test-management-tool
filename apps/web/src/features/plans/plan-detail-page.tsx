'use client';

import { SectionCard } from '@/features/reports/report-ui';
import { TimeTotals } from '@/features/time/time-totals';
import { totalOf, type PlanDTO } from '@tmt/shared';
import { JUDGEMENT_LABELS } from '@/lib/labels';
import {
  ClipboardX,
  Ellipsis,
  FileSpreadsheet,
  Lock,
  LockOpen,
  Pencil,
  Trash2,
} from 'lucide-react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { confirmAction, confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { PageHeader, type Crumb } from '@/components/common/page-header';
import { StatusPill } from '@/components/common/status-pill';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import { ApiError } from '@/services/client';
import { useCompletePlan, useDeletePlan, usePlan, useReopenPlan } from '@/services/plans';
import { formatDate, formatDateTime, pluralize } from '@/lib/format';
import { toId } from '@/lib/forms';
import { notifyError, notifySuccess } from '@/lib/notify';
import { routes, toQueryString } from '@/lib/routes';
import { PLAN_STATUS_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { ExportDialog } from './export-dialog';
import { PlanFormDialog } from './plan-form';
import { PlanJudgementCard } from './plan-judgement-card';
import { PlanOverviewCard } from './plan-overview-card';
import { PlanRunsCard } from './plan-runs-card';
import { PlanStatusPill } from './plan-status-pill';
import { suiteNamesOf, suitesLabel } from './plan-utils';
import { SignedCopyNote } from './signed-copy-note';
import { UnitCheckWarning, useUnitCheck } from './unit-check-warning';
import { TestPlanFormView } from './test-plan-form';
import { SummaryReport } from '@/features/reports/summary-report';

const LOCKED_HINT = 'Completed plans are locked — reopen the plan to change it';

export type PlanView = 'runs' | 'form' | 'summary';

/**
 * Test plan: header + actions, then two tabs — the plan (sign-off, overview, judgement, test runs)
 * and its summary report (any dimensions, or the team form by topic).
 */
export function PlanDetailPage({ view = 'runs' }: { view?: PlanView }) {
  const t = useT();
  const { projectId } = useProject();
  const params = useParams<{ planId?: string | string[] }>();
  const raw = params?.planId;
  const planId = toId(Array.isArray(raw) ? raw[0] : raw);
  const plan = usePlan(projectId, planId);
  const crumbs: Crumb[] = [{ label: 'Test plans', href: routes.plans(projectId) }];

  if (planId === null || plan.isError) {
    const notFound =
      planId === null || (plan.error instanceof ApiError && plan.error.status === 404);
    const back = (
      <Button asChild variant="outline" className="w-fit">
        <Link href={routes.plans(projectId)}>{t('Back to test plans')}</Link>
      </Button>
    );
    return (
      <>
        <PageHeader help="plan" title="Test plan" breadcrumbs={crumbs} />
        {notFound ? (
          <Card>
            <EmptyState
              icon={<ClipboardX className="size-6" strokeWidth={1.6} />}
              title={t('Test plan not found')}
              description={t('It may have been deleted, or the link is wrong.')}
              action={back}
            />
          </Card>
        ) : (
          <div className="flex max-w-[560px] flex-col gap-4">
            <ErrorAlert error={plan.error} onRetry={() => void plan.refetch()} />
            {back}
          </div>
        )}
      </>
    );
  }
  if (!plan.data)
    return (
      <div className="flex justify-center py-10">
        <Spinner />
      </div>
    );
  return <PlanDetail plan={plan.data} view={view} />;
}

function PlanDetail({ plan, view }: { plan: PlanDTO; view: PlanView }) {
  const t = useT();
  const { projectId, can } = useProject();
  const router = useRouter();
  const editor = useModalTarget<true>();
  const exporter = useModalTarget<true>();
  const [exportTarget, setExportTarget] = useState<string | undefined>(undefined);
  const complete = useCompletePlan(projectId);
  const unitCheck = useUnitCheck(projectId, plan.id);
  const reopen = useReopenPlan(projectId);
  const remove = useDeletePlan(projectId);

  const locked = plan.status === 'completed';
  const canWrite = can('writePlans');
  const editable = canWrite && !locked;
  const total = totalOf(plan.counts);
  const allExecuted = total > 0 && plan.counts.untested === 0;
  const suites = suitesLabel(suiteNamesOf(plan));

  const crumbs: Crumb[] = [
    ...(plan.release
      ? [
          {
            label: plan.release.name,
            href: `${routes.dashboard(projectId)}${toQueryString({ release: plan.release.id })}`,
          },
        ]
      : []),
    { label: 'Test plans', href: routes.plans(projectId) },
    { label: <span className="font-mono">{plan.docNo}</span> },
  ];

  const onComplete = async () => {
    const units = await unitCheck.load();
    if (units === null) return;
    confirmAction({
      title: 'Complete the plan and lock its results?',
      message: (
        <span className="flex flex-col gap-2">
          {plan.counts.untested > 0 && (
            <span className="font-semibold text-warning">
              {t('{cases} still untested.', {
                cases: pluralize(plan.counts.untested, 'run case'),
              })}
            </span>
          )}
          {!plan.overallJudgement && (
            <span>
              {plan.suggestedJudgement
                ? t('No overall judgement is set (suggested: {judgement}).', {
                    judgement: t(JUDGEMENT_LABELS[plan.suggestedJudgement]),
                  })
                : t('No overall judgement is set.')}
            </span>
          )}
          <span>
            {can('reopenPlan')
              ? t(
                  'Results, runs and plan details become read-only until you reopen the plan. Then export the report, sign it and attach the scan.',
                )
              : t(
                  'Results, runs and plan details become read-only — only a lead can reopen it. Then export the report, sign it and attach the scan.',
                )}
          </span>
          <UnitCheckWarning runs={units} />
        </span>
      ),
      confirmLabel: 'Complete & lock',
      onConfirm: async () => {
        try {
          await complete.mutateAsync(plan.id);
          notifySuccess(
            translateNow('{docNo} completed — results are locked.', { docNo: plan.docNo }),
          );
        } catch (err) {
          notifyError(err, 'Could not complete the plan');
        }
      },
    });
  };

  const onReopen = () =>
    confirmAction({
      title: 'Reopen the plan?',
      message:
        'Runs, results and plan details become editable again. Export a new report after the changes.',
      confirmLabel: 'Reopen',
      onConfirm: async () => {
        try {
          await reopen.mutateAsync(plan.id);
          notifySuccess(translateNow('{docNo} reopened.', { docNo: plan.docNo }));
        } catch (err) {
          notifyError(err, 'Could not reopen the plan');
        }
      },
    });

  const onDelete = () =>
    confirmDelete(
      `test plan ${plan.docNo}`,
      async () => {
        try {
          await remove.mutateAsync(plan.id);
          notifySuccess(translateNow('Test plan {docNo} deleted.', { docNo: plan.docNo }));
          router.push(routes.plans(projectId));
        } catch (err) {
          notifyError(err, 'Could not delete the test plan');
        }
      },
      <span className="mt-2 block">
        {t('Its')} {pluralize(plan.runs.length, 'run')} {t('and')} {pluralize(total, 'result')}{' '}
        {t('are deleted too.')}
      </span>,
    );

  const actions = (
    <>
      <Button
        variant="outline"
        onClick={() => {
          setExportTarget(undefined);
          exporter.open(true);
        }}
      >
        <FileSpreadsheet />

        {t('Export report')}
      </Button>

      {canWrite && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={locked ? 0 : undefined} className="inline-flex">
              <Button variant="outline" onClick={() => editor.open(true)} disabled={locked}>
                <Pencil />

                {t('Edit')}
              </Button>
            </span>
          </TooltipTrigger>
          {locked && <TooltipContent>{LOCKED_HINT}</TooltipContent>}
        </Tooltip>
      )}
      {!locked && can('completePlan') && (
        <Button
          onClick={() => void onComplete()}
          loading={complete.isPending || unitCheck.isLoading}
        >
          {!complete.isPending && !unitCheck.isLoading && <Lock />}
          {t('Complete & lock results')}
        </Button>
      )}
      {locked && can('reopenPlan') && (
        <Button variant="outline" onClick={onReopen} loading={reopen.isPending}>
          {!reopen.isPending && <LockOpen />}
          {t('Reopen')}
        </Button>
      )}
      {can('deletePlans') && (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="icon" aria-label={t('More plan actions')}>
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-56">
            <DropdownMenuItem variant="destructive" disabled={locked} onSelect={onDelete}>
              <Trash2 />

              {t('Delete plan')}
            </DropdownMenuItem>
            {locked && (
              <DropdownMenuLabel className="text-xs font-normal whitespace-normal text-muted-foreground">
                {t('Reopen the plan to delete it.')}
              </DropdownMenuLabel>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </>
  );

  return (
    <>
      <PageHeader
        help="plan"
        breadcrumbs={crumbs}
        eyebrow={<span className="font-mono">{t('Doc no. {docNo}', { docNo: plan.docNo })}</span>}
        badges={
          <>
            <PlanStatusPill status={plan.status} />
            {!locked && allExecuted && (
              <StatusPill tone={PLAN_STATUS_TONES.in_progress}>
                {t('All runs finished · ready to complete')}
              </StatusPill>
            )}
          </>
        }
        title={plan.title}
        subtitle={[
          plan.release ? t('Release {name}', { name: plan.release.name }) : t('No release'),
          suites ?? t('No test runs yet'),
          plan.createdBy
            ? t('Created {date} by {name}', {
                date: formatDate(plan.createdAt),
                name: plan.createdBy.displayName,
              })
            : t('Created {date}', { date: formatDate(plan.createdAt) }),
        ].join(' · ')}
        actions={actions}
      />

      <PlanTabs projectId={projectId} planId={plan.id} view={view} />

      {view === 'summary' ? (
        <SummaryReport projectId={projectId} releaseId={null} planId={plan.id} inPlan />
      ) : view === 'form' ? (
        <TestPlanFormView
          plan={plan}
          editable={can('editReports') && !locked}
          onExport={() => {
            setExportTarget('testplan');
            exporter.open(true);
          }}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {locked && (
            <Alert className="bg-secondary">
              <Lock />
              <AlertTitle>{t('Completed — results are locked')}</AlertTitle>
              <AlertDescription className="text-foreground">
                <p>
                  {t('Completed')} {formatDateTime(plan.completedAt)}
                  {plan.completedBy ? ` by ${plan.completedBy.displayName}` : ''}
                </p>
                <p>
                  {t('Runs, results and plan details can no longer be changed')}
                  {can('reopenPlan')
                    ? ' — reopen the plan to make changes.'
                    : ' — ask a lead to reopen the plan if something must change.'}
                </p>
              </AlertDescription>
            </Alert>
          )}

          <SignedCopyNote plan={plan} projectId={projectId} canWrite={canWrite} />

          <div className="grid items-stretch gap-6 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-7">
              <PlanOverviewCard
                plan={plan}
                projectId={projectId}
                editable={editable}
                lockedReason={canWrite && locked ? LOCKED_HINT : undefined}
              />
            </div>
            <div className="min-w-0 lg:col-span-5">
              <PlanJudgementCard plan={plan} projectId={projectId} editable={editable} />
            </div>
          </div>

          <SectionCard
            title={t('Time of this plan')}
            subtitle={t('Added up over its runs: hands-on, waiting and logged time.')}
          >
            <p className="px-5 pb-4 text-sm">
              <TimeTotals time={plan.time} />
            </p>
          </SectionCard>

          <PlanRunsCard
            plan={plan}
            editable={editable}
            canWrite={canWrite}
            canDelete={can('deletePlans')}
          />
        </div>
      )}

      <PlanFormDialog
        open={editor.opened}
        formKey={editor.key}
        plan={plan}
        onClose={editor.close}
      />
      <ExportDialog
        plan={plan}
        open={exporter.opened}
        formKey={exporter.key}
        onClose={exporter.close}
        initialTarget={exportTarget}
      />
    </>
  );
}

/** Tabs of the plan page; each is its own address so the summary can be linked. */
function PlanTabs({
  projectId,
  planId,
  view,
}: {
  projectId: number;
  planId: number;
  view: PlanView;
}) {
  const t = useT();
  const tabs: { value: PlanView; label: string; href: string }[] = [
    // In the order of the work: plan the topics, run the tests, report the results.
    { value: 'form', label: 'Test plan', href: routes.testPlanForm(projectId, planId) },
    { value: 'runs', label: 'Judgement & runs', href: routes.plan(projectId, planId) },
    { value: 'summary', label: 'Test report', href: routes.topicSummary(projectId, planId) },
  ];
  return (
    <nav aria-label={t('Test plan views')} className="mb-6 flex gap-1 border-b">
      {tabs.map((tab) => (
        <Link
          key={tab.value}
          href={tab.href}
          aria-current={view === tab.value ? 'page' : undefined}
          className={cn(
            '-mb-px border-b-2 px-3 py-2 text-sm font-medium transition-colors',
            view === tab.value
              ? 'border-primary text-primary'
              : 'border-transparent text-muted-foreground hover:text-foreground',
          )}
        >
          {t(tab.label)}
        </Link>
      ))}
    </nav>
  );
}
