'use client';

import type { PlanDTO } from '@tmt/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type MouseEvent } from 'react';
import { ExpandToggle } from '@/components/common/expand-toggle';
import { Badge } from '@/components/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { formatDate, pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { PlanJudgement, PlanProgress, PlanStatus, PlanUpdated } from './plan-cells';
import type { PlanGroup } from './plan-list-model';
import { PlanRowMenu, type PlanRowActions } from './plan-row-menu';
import { suiteNamesOf, suitesLabel } from './plan-utils';

const COLUMNS = 6;

/**
 * Test plans page list (board 4A): one table, a header row per release group (fold with the
 * chevron, dates at the right) when grouped, and a "⋯" menu on every row.
 */
export function PlanListTable({
  groups,
  grouped,
  actions,
}: {
  groups: PlanGroup[];
  /** false = no header rows (every group's plans in one run). */
  grouped: boolean;
  actions: PlanRowActions;
}) {
  const t = useT();
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const toggle = (key: string) =>
    setClosed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  return (
    <Table className="min-w-[960px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'min-w-[340px] pl-5')}>{t('Test plan')}</TableHead>
          <TableHead className={cn(TH, 'w-[240px]')}>{t('Progress')}</TableHead>
          <TableHead className={cn(TH, 'w-[150px]')}>{t('Judgement')}</TableHead>
          <TableHead className={cn(TH, 'w-[130px]')}>{t('Status')}</TableHead>
          <TableHead className={cn(TH, 'w-[150px]')}>{t('Updated')}</TableHead>
          <TableHead className={cn(TH, 'w-12 pr-3')}>
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => {
          const open = !grouped || !closed.has(g.key);
          return [
            grouped && (
              <GroupRow key={g.key} group={g} open={open} onToggle={() => toggle(g.key)} />
            ),
            ...(open ? g.plans.map((p) => <PlanRow key={p.id} plan={p} actions={actions} />) : []),
          ];
        })}
      </TableBody>
    </Table>
  );
}

/** "v1.0 [3]  ……  1 Dec 2026 – 31 Jan 2027": folds the plans of one release. */
function GroupRow({
  group,
  open,
  onToggle,
}: {
  group: PlanGroup;
  open: boolean;
  onToggle: () => void;
}) {
  const t = useT();
  const name = group.release?.name ?? t('No release');
  const { startDate, endDate } = group.release ?? { startDate: null, endDate: null };
  return (
    <TableRow className="cursor-pointer bg-muted/60 hover:bg-muted" onClick={onToggle}>
      <TableCell colSpan={COLUMNS - 1} className="py-2.5 pl-3">
        <div className="flex items-center gap-2">
          <ExpandToggle
            open={open}
            label={t(open ? 'Collapse {name}' : 'Expand {name}', { name })}
            onClick={(e) => {
              e.stopPropagation();
              onToggle();
            }}
          />
          <span className="font-semibold">{name}</span>
          <Badge variant="outline" className="rounded-full bg-background px-2">
            {group.plans.length}
          </Badge>
        </div>
      </TableCell>
      <TableCell className="py-2.5 pr-5 text-right text-xs whitespace-nowrap text-muted-foreground">
        {startDate || endDate
          ? `${startDate ? formatDate(startDate) : '…'} – ${endDate ? formatDate(endDate) : '…'}`
          : ''}
      </TableCell>
    </TableRow>
  );
}

function PlanRow({ plan, actions }: { plan: PlanDTO; actions: PlanRowActions }) {
  const t = useT();
  const { projectId } = useProject();
  const router = useRouter();
  const href = routes.plan(projectId, plan.id);
  const suites = suitesLabel(suiteNamesOf(plan));
  const open = (e: MouseEvent<HTMLTableRowElement>) => {
    if ((e.target as HTMLElement).closest('a, button, input, [role="button"], [role="menuitem"]'))
      return;
    if (window.getSelection()?.toString()) return; // selecting text, not opening
    router.push(href);
  };
  return (
    <TableRow className="cursor-pointer" onClick={open}>
      <TableCell className="max-w-[520px] min-w-[340px] py-3 pl-5 align-top whitespace-normal">
        <Link
          href={href}
          className="block text-sm font-semibold [overflow-wrap:anywhere] text-foreground hover:underline"
        >
          {plan.title}
        </Link>
        <p className="font-mono text-xs text-muted-foreground">
          {plan.docNo} · {pluralize(plan.runs.length, 'run')}
        </p>
        {suites && (
          <p className="line-clamp-1 text-xs text-muted-foreground" title={suites}>
            {suites}
          </p>
        )}
      </TableCell>
      <TableCell className="w-[240px] max-w-[240px] py-3 align-top whitespace-normal">
        <PlanProgress plan={plan} />
      </TableCell>
      <TableCell className="py-3 align-top">
        <PlanJudgement plan={plan} />
      </TableCell>
      <TableCell className="py-3 align-top">
        <PlanStatus plan={plan} />
      </TableCell>
      <TableCell className="py-3 align-top whitespace-nowrap">
        <PlanUpdated plan={plan} />
      </TableCell>
      <TableCell className="py-2 pr-3 align-top">
        <PlanRowMenu plan={plan} actions={actions} />
      </TableCell>
    </TableRow>
  );
}
