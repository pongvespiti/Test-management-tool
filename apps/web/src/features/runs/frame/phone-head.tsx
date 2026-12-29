'use client';

import { executedOf, totalOf, type RunDTO } from '@tmt/shared';
import { Copy, Download, Ellipsis, FileChartColumn, ListChecks, Repeat } from 'lucide-react';
import Link from 'next/link';
import { PageHelp } from '@/components/common/page-help';
import { StackedProgress } from '@/components/common/stacked-progress';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { useReleases } from '@/services/projects';
import { runDue } from '../due';
import { HandBackButton } from '../hand-back-button';
import { RunDetails } from './run-details';
import type { SideTab } from './side-panel';
import { UnitButton } from './unit-button';
import { useRunExcel } from './use-run-excel';

/**
 * The head of the run page on a phone: the case list button, run, scenario, release, build,
 * progress, the other actions and the unit with its state.
 */
export function PhoneHead({
  run,
  tab,
  onTab,
  onList,
  onRerun,
  onDuplicate,
}: {
  run: RunDTO;
  tab: SideTab;
  onTab: (tab: SideTab) => void;
  onList: () => void;
  onRerun?: () => void;
  onDuplicate?: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const release = useReleases(projectId).data?.find((r) => r.id === run.planReleaseId);
  const { downloading, download } = useRunExcel(run);
  const due = runDue(run);
  const more = run.environment.length;
  return (
    <header data-phone-head className="flex min-w-0 flex-col gap-2 border-b bg-card px-3 py-2">
      <div className="flex min-w-0 items-center gap-2">
        <Button
          type="button"
          variant="outline"
          size="icon"
          aria-label={t('Case list')}
          onClick={onList}
        >
          <ListChecks />
        </Button>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="shrink-0 font-mono text-sm font-bold">{run.code}</span>
            <h1 className="min-w-0 flex-1 truncate text-sm font-semibold">
              {run.scenario || run.code}
            </h1>
            <span className="shrink-0 text-sm font-bold">
              {executedOf(run.counts)} / {totalOf(run.counts)}
              <span className="sr-only"> {t('cases tested')}</span>
            </span>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            {release && <Badge variant="outline">{release.name}</Badge>}
            {run.build && (
              <span>
                {t('Build')} {run.build.name}
              </span>
            )}
            {due?.overdue && (
              <span className="font-semibold text-destructive">
                {t('Due')} {formatDate(due.date)} ({t('overdue')})
              </span>
            )}
          </div>
          <StackedProgress counts={run.counts} height={5} />
        </div>
        <Popover>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label={t('More')}
              loading={downloading}
            >
              <Ellipsis />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="max-h-[70vh] w-[min(320px,92vw)] overflow-y-auto">
            <div className="flex flex-col items-stretch gap-2">
              <p className="m-0 text-sm">
                {t('Tester')} {run.tester?.displayName ?? t('not set')}
                {due ? ` · ${t('Due')} ${formatDate(due.date)}` : ''}
              </p>
              <Button asChild variant="outline">
                <Link href={routes.runReport(projectId, run.id)}>
                  <FileChartColumn />
                  {t('Test run report')}
                </Link>
              </Button>
              <Button type="button" variant="outline" onClick={() => void download()}>
                <Download />
                {t('Excel')}
              </Button>
              {onRerun && (
                <Button type="button" variant="outline" onClick={onRerun}>
                  <Repeat />
                  {t('Re-run…')}
                </Button>
              )}
              {onDuplicate && (
                <Button type="button" variant="outline" onClick={onDuplicate}>
                  <Copy />
                  {t('Duplicate for a new configuration…')}
                </Button>
              )}
              <HandBackButton run={run} />
              <p className="m-0 text-xs text-muted-foreground">
                {t(
                  'Editing the run, a result for many cases, Add cases and JUnit upload are done on a computer.',
                )}
              </p>
              <RunDetails run={run} />
              <PageHelp helpKey="run" />
            </div>
          </PopoverContent>
        </Popover>
      </div>
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <UnitButton run={run} tab={tab} onTab={onTab} />
        {more > 0 && (
          <Button
            type="button"
            variant="link"
            size="sm"
            onClick={() => onTab(tab === 'unit' ? 'cases' : 'unit')}
          >
            {t('+{count} more values', { count: more })}
          </Button>
        )}
      </div>
    </header>
  );
}
