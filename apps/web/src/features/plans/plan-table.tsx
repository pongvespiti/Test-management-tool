'use client';

import { totalOf, type PlanDTO, type RunSummaryDTO } from '@tmt/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { MonoId } from '@/components/common/mono-id';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { envSummary, suiteNamesOf, suitesLabel } from './plan-utils';
import { PlanJudgement, PlanProgress, PlanStatus } from './plan-cells';

interface PlanTableProps {
  plans: PlanDTO[];
  /** `count` = number of runs, `chips` = run codes with their scenario (dashboard). */
  runs?: 'count' | 'chips';
}

const MAX_CHIPS = 4;

/**
 * Test plans of one release with progress, judgement and status (dashboard). The title is the
 * link; the row is clickable too. The Test plans page has its own grouped list (`PlanListTable`).
 */
export function PlanTable({ plans, runs = 'count' }: PlanTableProps) {
  const t = useT();
  const { projectId } = useProject();
  const router = useRouter();
  const open = (e: MouseEvent<HTMLTableRowElement>, href: string) => {
    if ((e.target as HTMLElement).closest('a, button, input, [role="button"]')) return;
    if (window.getSelection()?.toString()) return; // selecting text, not opening
    router.push(href);
  };

  return (
    <Table className="min-w-[920px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'pl-5')}>{t('Test plan')}</TableHead>
          <TableHead className={TH}>
            {runs === 'chips' ? t('Test runs (configurations)') : t('Runs')}
          </TableHead>
          <TableHead className={cn(TH, 'min-w-[230px]')}>{t('Progress')}</TableHead>
          <TableHead className={TH}>{t('Judgement')}</TableHead>
          <TableHead className={cn(TH, 'pr-5')}>{t('Status')}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {plans.map((p) => {
          const href = routes.plan(projectId, p.id);
          const suites = suitesLabel(suiteNamesOf(p));
          return (
            <TableRow key={p.id} className="cursor-pointer" onClick={(e) => open(e, href)}>
              <TableCell className="max-w-[420px] py-3 pl-5 align-top whitespace-normal">
                <MonoId className="text-muted-foreground">{p.docNo}</MonoId>
                <Link
                  href={href}
                  className="block text-sm font-semibold [overflow-wrap:anywhere] text-foreground hover:underline"
                >
                  {p.title}
                </Link>
                <p className="text-xs text-muted-foreground">
                  {suites ? `${suites} · ` : ''}
                  {pluralize(totalOf(p.counts), 'run case')}
                </p>
              </TableCell>
              <TableCell className="py-3 align-top">
                {runs === 'chips' ? <RunChips runs={p.runs} /> : p.runs.length}
              </TableCell>
              <TableCell className="min-w-[230px] py-3 align-top">
                <PlanProgress plan={p} />
              </TableCell>
              <TableCell className="py-3 align-top">
                <PlanJudgement plan={p} />
              </TableCell>
              <TableCell className="py-3 pr-5 align-top">
                <PlanStatus plan={p} />
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

/** Run codes as small chips (`KR_01  AP · iOS`); the rest folds into "+N more". */
function RunChips({ runs }: { runs: RunSummaryDTO[] }) {
  const t = useT();
  if (runs.length === 0) return <span className="text-sm text-muted-foreground">—</span>;
  const shown = runs.slice(0, MAX_CHIPS);
  const rest = runs.slice(MAX_CHIPS);
  return (
    <div className="flex max-w-[260px] flex-wrap items-center gap-1.5">
      {shown.map((r) => {
        const detail = r.scenario || envSummary(r.environment, 2);
        return (
          <span
            key={r.id}
            title={detail ? `${r.code} · ${detail}` : r.code}
            className="inline-flex h-6 max-w-[250px] items-center overflow-hidden rounded-md bg-secondary px-2 text-xs font-medium whitespace-nowrap text-[#343a40]"
          >
            <span className="font-mono font-semibold">{r.code}</span>
            {detail && <span className="ml-1.5 truncate">{detail}</span>}
          </span>
        );
      })}
      {rest.length > 0 && (
        <Tooltip>
          <TooltipTrigger asChild>
            <span tabIndex={0} className="text-xs font-semibold text-muted-foreground">
              {t('+{count} more', { count: rest.length })}
            </span>
          </TooltipTrigger>
          <TooltipContent>{rest.map((r) => r.code).join(', ')}</TooltipContent>
        </Tooltip>
      )}
    </div>
  );
}
