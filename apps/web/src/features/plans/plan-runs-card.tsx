'use client';

import {
  executedOf,
  formatPercent,
  passRateOf,
  totalOf,
  type PlanDTO,
  type RunDTO,
} from '@tmt/shared';
import { JUDGEMENT_LABELS } from '@/lib/labels';
import {
  Copy,
  Ellipsis,
  ExternalLink,
  FileText,
  Pencil,
  Play,
  Plus,
  Repeat,
  Sheet,
  Trash2,
  ListFilter,
} from 'lucide-react';
import Link from 'next/link';
import { Fragment, type ReactNode } from 'react';
import { JudgementBadge } from '@/components/common/badges';
import { confirmDelete } from '@/components/common/confirm-host';
import { EmptyState } from '@/components/common/empty-state';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { HEAD_ROW, SectionCard, TH } from '@/features/reports/report-ui';
import { useModalTarget } from '@/hooks/use-modal-target';
import { translateNow, useT } from '@/lib/i18n';
import { useInvalidateReports } from '@/services/reports';
import { useDeleteRun, useRuns } from '@/services/runs';
import { formatDate, pluralize } from '@/lib/format';
import { notifyError, notifySuccess } from '@/lib/notify';
import { runDue } from '@/features/runs/due';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { NewRunForm } from './new-run-form';
import { planOutline } from './plan-outline';
import { envSummary } from './plan-utils';
import { DuplicateRunForm, EditRunForm, RerunForm } from './run-forms';

const LOCKED = 'The plan is completed — reopen it to change runs';
/** Environment values shown in the table; the tooltip lists all of them. */
const ENV_SHOWN = 2;
/** Columns of the runs table (topic and suite rows span them all). */
const COLUMNS = 7;

interface Props {
  plan: PlanDTO;
  /** Tester or lead and the plan is not completed. */
  editable: boolean;
  /** Lead: may delete runs. */
  canDelete: boolean;
  /** Tester or lead (shows the run actions, disabled while the plan is locked). */
  canWrite: boolean;
}

/** Runs (configurations / Test IDs) of a plan with their progress, judgement and actions. */
export function PlanRunsCard({ plan, editable, canDelete, canWrite }: Props) {
  const t = useT();
  const { projectId } = useProject();
  const runs = useRuns(projectId, plan.id);
  const removeRun = useDeleteRun(projectId);
  const invalidateReports = useInvalidateReports(projectId);
  const creator = useModalTarget<true>();
  const editor = useModalTarget<RunDTO>();
  const duplicator = useModalTarget<RunDTO>();
  const rerunner = useModalTarget<RunDTO>();
  const list = runs.data ?? [];
  const locked = plan.status === 'completed';

  const onDelete = (run: RunDTO) =>
    confirmDelete(
      `run ${run.code}`,
      async () => {
        try {
          await removeRun.mutateAsync(run.id);
          invalidateReports();
          notifySuccess(translateNow('Run {code} deleted.', { code: run.code }));
        } catch (err) {
          notifyError(err, 'Could not delete the run');
        }
      },
      <span className="mt-2 block">
        {translateNow('Its {cases} and {results} are deleted with it.', {
          cases: pluralize(totalOf(run.counts), 'case'),
          results: pluralize(executedOf(run.counts), 'recorded result'),
        })}
      </span>,
    );

  const newRunButton = canWrite && (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={locked ? 0 : undefined} className="inline-flex">
          <Button onClick={() => creator.open(true)} disabled={!editable}>
            <Plus />

            {t('New test run')}
          </Button>
        </span>
      </TooltipTrigger>
      {locked && <TooltipContent>{LOCKED}</TooltipContent>}
    </Tooltip>
  );

  return (
    <SectionCard
      title={t('Test runs (configurations)')}
      subtitle={t(
        'Topics and sub-topics (suites) of the plan; each test run executes a suite on one configuration — its Test ID',
      )}
      actions={
        <>
          <Button asChild variant="outline">
            <Link href={`${routes.runs(projectId)}?plan=${plan.id}`}>
              <ListFilter />
              {t('View in Test runs')}
            </Link>
          </Button>
          {newRunButton}
        </>
      }
      flush
    >
      {runs.isPending ? (
        <div className="flex justify-center py-10">
          <Spinner />
        </div>
      ) : runs.isError ? (
        <div className="px-5 pb-5">
          <ErrorAlert error={runs.error} onRetry={() => void runs.refetch()} />
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          compact
          icon={<Play className="size-6" strokeWidth={1.6} />}
          title={t('No test runs yet')}
          description={t(
            'Add a run for each configuration you test: pick a suite, filter its cases and record the test environment.',
          )}
          action={newRunButton}
        />
      ) : (
        <Table className="min-w-[960px]">
          <TableHeader>
            <TableRow className={HEAD_ROW}>
              <TableHead className={cn(TH, 'pl-5')}>{t('Test ID')}</TableHead>
              <TableHead className={TH}>{t('Environment')}</TableHead>
              <TableHead className={TH}>{t('Tester · date')}</TableHead>
              <TableHead className={cn(TH, 'min-w-[190px]')}>{t('Results')}</TableHead>
              <TableHead className={cn(TH, 'text-right')}>{t('Pass rate')}</TableHead>
              <TableHead className={TH}>{t('Judgement')}</TableHead>
              <TableHead className={cn(TH, 'w-14 pr-5')}>
                <span className="sr-only">{t('Actions')}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {planOutline(list).map((topic) => (
              <Fragment key={topic.topic ?? `suite-${topic.suites[0]!.suite.id}`}>
                {topic.topic !== null && (
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableCell colSpan={COLUMNS} className="py-2 pl-5 text-sm font-bold">
                      {topic.number}. {topic.topic}
                      <SummaryLink
                        href={routes.topicSummary(projectId, plan.id, topic.topic)}
                        topic={topic.topic}
                      />
                    </TableCell>
                  </TableRow>
                )}
                {topic.suites.map((s) => (
                  <Fragment key={s.suite.id}>
                    <TableRow className="hover:bg-transparent">
                      <TableCell
                        colSpan={COLUMNS}
                        className={cn(
                          'py-2 text-sm font-semibold',
                          topic.topic === null ? 'pl-5' : 'pl-9',
                        )}
                      >
                        {s.number}
                        {topic.topic === null ? '.' : ''} {s.suite.name}{' '}
                        <MonoId className="ml-1 text-muted-foreground">{s.suite.prefix}</MonoId>
                        <span className="ml-2 text-xs font-normal text-muted-foreground">
                          {pluralize(s.runs.length, 'test run')}
                        </span>
                        <SummaryLink
                          href={routes.topicSummary(projectId, plan.id, s.suite.name)}
                          topic={s.suite.name}
                        />
                      </TableCell>
                    </TableRow>
                    {s.runs.map((run) => (
                      <RunRow
                        key={run.id}
                        run={run}
                        projectId={projectId}
                        canWrite={canWrite}
                        canDelete={canDelete}
                        locked={locked}
                        indent={topic.topic !== null}
                        onEdit={() => editor.open(run)}
                        onDuplicate={() => duplicator.open(run)}
                        onRerun={() => rerunner.open(run)}
                        onDelete={() => onDelete(run)}
                      />
                    ))}
                  </Fragment>
                ))}
              </Fragment>
            ))}
          </TableBody>
        </Table>
      )}

      <RunDialog
        open={creator.opened}
        onClose={creator.close}
        title={t('New test run · {docNo}', { docNo: plan.docNo })}
      >
        <NewRunForm
          key={creator.key}
          projectId={projectId}
          planId={plan.id}
          releaseId={plan.release?.id ?? null}
          existingRuns={list}
          onDone={creator.close}
        />
      </RunDialog>
      <RunDialog
        open={editor.opened}
        onClose={editor.close}
        title={
          editor.target
            ? t('Edit test run {code}', { code: editor.target.code })
            : t('Edit test run')
        }
      >
        {editor.target && (
          <EditRunForm
            key={editor.key}
            projectId={projectId}
            run={editor.target}
            onDone={editor.close}
          />
        )}
      </RunDialog>
      <RunDialog
        open={duplicator.opened}
        onClose={duplicator.close}
        title={
          duplicator.target
            ? t('Duplicate test run {code}', { code: duplicator.target.code })
            : t('Duplicate test run')
        }
      >
        {duplicator.target && (
          <DuplicateRunForm
            key={duplicator.key}
            projectId={projectId}
            run={duplicator.target}
            planRuns={list}
            onDone={duplicator.close}
          />
        )}
      </RunDialog>
      <RunDialog
        open={rerunner.opened}
        onClose={rerunner.close}
        title={rerunner.target ? t('Re-run {code}', { code: rerunner.target.code }) : t('Re-run')}
        narrow
      >
        {rerunner.target && (
          <RerunForm
            key={rerunner.key}
            projectId={projectId}
            run={rerunner.target}
            planRuns={list}
            onDone={rerunner.close}
          />
        )}
      </RunDialog>
    </SectionCard>
  );
}

function RunDialog({
  open,
  onClose,
  title,
  narrow = false,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  /** 620px instead of 780px. */
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        aria-describedby={undefined}
        className={narrow ? 'sm:max-w-[620px]' : 'sm:max-w-[780px]'}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

interface RunRowProps {
  run: RunDTO;
  projectId: number;
  canWrite: boolean;
  canDelete: boolean;
  locked: boolean;
  /** Under a topic: indented one more level. */
  indent: boolean;
  onEdit: () => void;
  onDuplicate: () => void;
  onRerun: () => void;
  onDelete: () => void;
}

function RunRow({
  run,
  projectId,
  canWrite,
  canDelete,
  locked,
  indent,
  onEdit,
  onDuplicate,
  onRerun,
  onDelete,
}: RunRowProps) {
  const t = useT();
  const href = routes.run(projectId, run.id);
  const due = runDue(run);
  const filledEnv = run.environment.filter((e) => e.value.trim() !== '');
  const passRate = passRateOf(run.counts);

  return (
    <TableRow>
      <TableCell
        className={cn(
          'max-w-[240px] py-3 align-top whitespace-normal',
          indent ? 'pl-[52px]' : 'pl-9',
        )}
      >
        <Link href={href} className="font-mono text-sm font-semibold text-primary hover:underline">
          {run.code}
        </Link>
        {run.scenario && (
          <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">{run.scenario}</p>
        )}
        {run.build && (
          <p className="text-xs [overflow-wrap:anywhere] text-muted-foreground">
            {t('Build')}{' '}
            <span className="font-mono font-semibold text-foreground">{run.build.name}</span>
          </p>
        )}
        {run.sourceRun && (
          <Link
            href={routes.run(projectId, run.sourceRun.id)}
            title={t('Open the source run {code}', { code: run.sourceRun.code })}
            className="mt-1.5 inline-flex items-center gap-1 rounded-sm bg-[#f3f0ff] px-1.5 py-0.5 text-xs font-semibold [overflow-wrap:anywhere] text-[#5f3dc4] hover:underline"
          >
            <Repeat aria-hidden className="size-3 shrink-0" strokeWidth={2} />
            {t('Re-run of')} {run.sourceRun.code}
          </Link>
        )}
      </TableCell>
      <TableCell className="max-w-[200px] py-3 align-top whitespace-normal">
        {filledEnv.length === 0 ? (
          <span className="text-sm text-muted-foreground">{t('Not recorded')}</span>
        ) : (
          <Tooltip>
            <TooltipTrigger asChild>
              <div
                tabIndex={0}
                aria-label={t('Environment: {items}', {
                  items: filledEnv.map((e) => `${e.label} ${e.value}`).join(', '),
                })}
                className="cursor-help"
              >
                <p className="line-clamp-2 text-sm underline decoration-[#adb5bd] decoration-dotted underline-offset-[3px]">
                  {envSummary(filledEnv, ENV_SHOWN)}
                </p>
                {filledEnv.length > ENV_SHOWN && (
                  <p className="text-xs text-muted-foreground">
                    +{filledEnv.length - ENV_SHOWN} {t('more')}
                  </p>
                )}
              </div>
            </TooltipTrigger>
            <TooltipContent className="max-w-80">
              <ul className="grid gap-0.5">
                {filledEnv.map((e, i) => (
                  <li key={`${e.label}-${i}`}>
                    <span className="font-semibold opacity-70">{e.label}:</span> {e.value}
                  </li>
                ))}
              </ul>
            </TooltipContent>
          </Tooltip>
        )}
      </TableCell>
      <TableCell className="py-3 align-top whitespace-nowrap">
        <p className="text-sm">{run.tester?.displayName ?? '—'}</p>
        <p className="text-xs text-muted-foreground">
          {run.testedDate ? formatDate(run.testedDate) : t('No date')}
        </p>
        {due && (
          <p
            className={
              due.overdue ? 'text-xs font-medium text-destructive' : 'text-xs text-muted-foreground'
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
        {formatPercent(passRate, 1)}
      </TableCell>
      <TableCell className="py-3 align-top">
        <JudgementBadge judgement={run.judgement} />
        {!run.judgement && run.suggestedJudgement && (
          <p className="mt-1 text-xs text-muted-foreground">
            {t('Suggested:')} {JUDGEMENT_LABELS[run.suggestedJudgement]}
          </p>
        )}
      </TableCell>
      <TableCell className="py-3 pr-5 align-top">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={t('Actions for run {code}', { code: run.code })}
              className="text-muted-foreground"
            >
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem asChild>
              <Link href={href}>
                <ExternalLink />

                {t('Open run')}
              </Link>
            </DropdownMenuItem>
            <DropdownMenuItem asChild>
              <Link href={routes.runReport(projectId, run.id)}>
                <FileText />

                {t('Test run report')}
              </Link>
            </DropdownMenuItem>
            {canWrite && (
              <>
                <DropdownMenuSeparator />
                {locked && (
                  <DropdownMenuLabel className="text-xs font-normal whitespace-normal text-muted-foreground">
                    {LOCKED}
                  </DropdownMenuLabel>
                )}
                <DropdownMenuItem onSelect={onEdit} disabled={locked}>
                  <Pencil />

                  {t('Edit test run…')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onDuplicate} disabled={locked}>
                  <Copy />

                  {t('Duplicate for a new configuration…')}
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={onRerun} disabled={locked}>
                  <Repeat />

                  {t('Re-run NG / blocked…')}
                </DropdownMenuItem>
              </>
            )}
            {canDelete && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuItem variant="destructive" onSelect={onDelete} disabled={locked}>
                  <Trash2 />

                  {t('Delete test run')}
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

/** Opens the summary report of a topic or sub-topic (all its test runs). */
function SummaryLink({ href, topic }: { href: string; topic: string }) {
  const t = useT();
  return (
    <Link
      href={href}
      aria-label={t('Test report of {topic}', { topic })}
      className="ml-3 inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
    >
      <Sheet aria-hidden className="size-3.5" />

      {t('Test report')}
    </Link>
  );
}
