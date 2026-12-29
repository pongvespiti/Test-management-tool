'use client';

import type { RunDTO } from '@tmt/shared';
import {
  ChevronRight,
  Copy,
  Download,
  Ellipsis,
  FileChartColumn,
  FileCode,
  ListPlus,
  Maximize2,
  Pencil,
  Repeat,
} from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { PlanStatusBadge } from '@/components/common/badges';
import { PageHelp } from '@/components/common/page-help';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { notifyError } from '@/lib/notify';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { downloadRunReport } from '@/services/automation';
import { runDue } from '../due';
import { HandBackButton } from '../hand-back-button';
import { Property } from '../run-ui';

export interface RunActions {
  onEdit?: () => void;
  onAddCases?: () => void;
  onRerun?: () => void;
  onDuplicate?: () => void;
  onJunit?: () => void;
  /** Wide screens: the focus view (F). */
  onFocus?: () => void;
}

/** The head of the run page: where it is, what it is called, who and when, and its actions. */
export function RunHead({ run, actions }: { run: RunDTO; actions: RunActions }) {
  const t = useT();
  const { projectId } = useProject();
  const [downloading, setDownloading] = useState(false);
  const due = runDue(run);

  const download = async () => {
    setDownloading(true);
    try {
      await downloadRunReport(projectId, run);
    } catch (err) {
      notifyError(err, 'Could not download the Excel report');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-0.5 max-sm:grid-cols-1">
      <Breadcrumb>
        <BreadcrumbList className="text-xs">
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={routes.plans(projectId)}>{t('Test plans')}</Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbLink asChild>
              <Link href={routes.plan(projectId, run.planId)} className="font-mono">
                {run.planDocNo}
              </Link>
            </BreadcrumbLink>
          </BreadcrumbItem>
          <BreadcrumbSeparator />
          <BreadcrumbItem>
            <BreadcrumbPage className="font-mono">{run.code}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
      <div className="col-start-2 row-start-1 flex flex-wrap items-center justify-end gap-2 max-sm:col-start-1 max-sm:row-start-auto max-sm:justify-start">
        <HandBackButton run={run} />
        {actions.onFocus && (
          <Button type="button" variant="outline" size="sm" onClick={actions.onFocus}>
            <Maximize2 />
            {t('Full screen')}
            <Kbd aria-hidden>F</Kbd>
          </Button>
        )}
        <Button asChild variant="outline" size="sm">
          <Link href={routes.runReport(projectId, run.id)} aria-label={t('Test run report')}>
            <FileChartColumn />
            {t('Report')}
          </Link>
        </Button>
        {actions.onEdit && (
          <Button
            variant="outline"
            size="sm"
            aria-label={t('Edit test run')}
            onClick={actions.onEdit}
          >
            <Pencil />
            {t('Edit')}
          </Button>
        )}
        <DropdownMenu modal={false}>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" loading={downloading}>
              {t('More')}
              <Ellipsis />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={() => void download()}>
              <Download />
              {t('Excel')}
            </DropdownMenuItem>
            {actions.onJunit && (
              <DropdownMenuItem onSelect={actions.onJunit}>
                <FileCode />
                {t('Upload JUnit results…')}
              </DropdownMenuItem>
            )}
            {actions.onAddCases && (
              <DropdownMenuItem onSelect={actions.onAddCases}>
                <ListPlus />
                {t('Add cases…')}
              </DropdownMenuItem>
            )}
            {actions.onRerun && (
              <DropdownMenuItem onSelect={actions.onRerun}>
                <Repeat />
                {t('Re-run…')}
              </DropdownMenuItem>
            )}
            {actions.onDuplicate && (
              <DropdownMenuItem onSelect={actions.onDuplicate}>
                <Copy />
                {t('Duplicate for a new configuration…')}
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="col-span-full flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
        <h1 className="min-w-0 text-lg leading-7 font-semibold [overflow-wrap:anywhere]">
          {run.scenario || run.code}
        </h1>
        <PageHelp helpKey="run" />
        <PlanStatusBadge status={run.planStatus} />
        <span className="text-sm text-muted-foreground">
          {run.build ? `${t('Build')} ${run.build.name} · ` : ''}
          {t('Tester')} {run.tester?.displayName ?? t('not set')}
          {due ? (
            <span className={due.overdue ? 'font-semibold text-destructive' : undefined}>
              {` · ${t('Due')} ${formatDate(due.date)}${due.overdue ? ` (${t('overdue')})` : ''}`}
            </span>
          ) : null}
        </span>
        <Popover>
          <PopoverTrigger asChild>
            <Button variant="link" size="sm" className="h-6 px-0">
              {t('Run details')}
              <ChevronRight />
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-[min(360px,90vw)]">
            <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2">
              <Property label={t('Suite')}>{run.suite.name}</Property>
              <Property label={t('Test ID')}>{run.code}</Property>
              <Property label={t('Tested')}>
                {run.testedDate ? formatDate(run.testedDate) : '—'}
              </Property>
              <Property label={t('Re-run of')}>
                {run.sourceRun ? (
                  <Link
                    href={routes.run(projectId, run.sourceRun.id)}
                    className="inline-flex items-center gap-1 text-primary hover:underline"
                  >
                    <Repeat className="size-3" aria-hidden />
                    {run.sourceRun.code}
                  </Link>
                ) : (
                  '—'
                )}
              </Property>
              <Property label={t('Report doc. no.')}>{run.reportDocNo || '—'}</Property>
            </dl>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
