'use client';

import type { PlanDTO } from '@tmt/shared';
import { useRouter } from 'next/navigation';
import { RowMenu } from '@/components/common/row-menu';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';

export interface PlanRowActions {
  onExport: (plan: PlanDTO) => void;
  onDuplicate: (plan: PlanDTO) => void;
  onDelete: (plan: PlanDTO) => void;
}

/** The "⋯" menu of a plan row: Open, Export Excel, Print, Duplicate, Delete. */
export function PlanRowMenu({ plan, actions }: { plan: PlanDTO; actions: PlanRowActions }) {
  const router = useRouter();
  const { projectId, can } = useProject();
  return (
    <RowMenu
      name={plan.docNo}
      items={[
        { label: 'Open|menu', onSelect: () => router.push(routes.plan(projectId, plan.id)) },
        { label: 'Export Excel…', onSelect: () => actions.onExport(plan) },
        {
          label: 'Print',
          onSelect: () => router.push(routes.testPlanPrint(projectId, plan.id)),
        },
        {
          label: 'Duplicate…',
          onSelect: () => actions.onDuplicate(plan),
          visible: can('writePlans'),
        },
        {
          label: 'Delete',
          onSelect: () => actions.onDelete(plan),
          destructive: true,
          disabled: plan.status === 'completed',
          visible: can('deletePlans'),
        },
      ]}
    />
  );
}
