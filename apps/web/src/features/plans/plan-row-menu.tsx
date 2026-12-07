'use client';

import type { PlanDTO } from '@tmt/shared';
import { MoreHorizontal } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { IconButton } from '@/components/common/icon-button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';

export interface PlanRowActions {
  onExport: (plan: PlanDTO) => void;
  onDuplicate: (plan: PlanDTO) => void;
  onDelete: (plan: PlanDTO) => void;
}

/** The "⋯" menu of a plan row: Open, Export Excel, Print, Duplicate, Delete. */
export function PlanRowMenu({ plan, actions }: { plan: PlanDTO; actions: PlanRowActions }) {
  const t = useT();
  const router = useRouter();
  const { projectId, can } = useProject();
  const canWrite = can('writePlans');
  const canDelete = can('deletePlans');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton label={t('Actions for {name}', { name: plan.docNo })}>
          <MoreHorizontal />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => router.push(routes.plan(projectId, plan.id))}>
          {t('Open')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => actions.onExport(plan)}>
          {t('Export Excel…')}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => router.push(routes.testPlanPrint(projectId, plan.id))}>
          {t('Print')}
        </DropdownMenuItem>
        {canWrite && (
          <DropdownMenuItem onSelect={() => actions.onDuplicate(plan)}>
            {t('Duplicate…')}
          </DropdownMenuItem>
        )}
        {canDelete && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              disabled={plan.status === 'completed'}
              onSelect={() => actions.onDelete(plan)}
            >
              {t('Delete')}
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
