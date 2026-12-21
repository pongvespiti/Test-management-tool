'use client';

import type { PlanDTO } from '@tmt/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { MouseEvent } from 'react';
import { GroupHeaderRow } from '@/components/common/group-header-row';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { useFoldedGroups } from '@/hooks/use-folded-groups';
import { formatDateSpan, pluralize } from '@/lib/format';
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
  const folding = useFoldedGroups();

  return (
    <Table className="min-w-[960px]">
      <TableHeader>
        <TableRow className={HEAD_ROW}>
          <TableHead className={cn(TH, 'min-w-[300px] pl-5')}>{t('Test plan')}</TableHead>
          <TableHead className={cn(TH, 'w-[220px] min-w-[200px]')}>{t('Progress')}</TableHead>
          <TableHead className={cn(TH, 'w-[140px] min-w-[140px]')}>{t('Judgement')}</TableHead>
          <TableHead className={cn(TH, 'w-[130px]')}>{t('Status')}</TableHead>
          <TableHead className={cn(TH, 'w-[120px]')}>{t('Updated')}</TableHead>
          <TableHead className={cn(TH, 'w-12 pr-3')}>
            <span className="sr-only">{t('Actions')}</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {groups.map((g) => {
          const open = !grouped || folding.isOpen(g.key);
          return [
            grouped && (
              <GroupRow key={g.key} group={g} open={open} onToggle={() => folding.toggle(g.key)} />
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
  const { startDate, endDate } = group.release ?? { startDate: null, endDate: null };
  return (
    <GroupHeaderRow
      name={group.release?.name ?? t('No release')}
      count={group.plans.length}
      open={open}
      onToggle={onToggle}
      columns={COLUMNS}
      aside={formatDateSpan(startDate, endDate)}
    />
  );
}

function PlanRow({ plan, actions }: { plan: PlanDTO; actions: PlanRowActions }) {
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
      <TableCell className="max-w-[520px] min-w-[300px] py-3 pl-5 align-top whitespace-normal">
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
      <TableCell className="w-[220px] max-w-[260px] min-w-[200px] py-3 align-top whitespace-normal">
        <PlanProgress plan={plan} />
      </TableCell>
      <TableCell className="min-w-[140px] py-3 align-top whitespace-nowrap">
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
