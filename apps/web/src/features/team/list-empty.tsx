'use client';

import type { TeamTopicsDTO } from '@tmt/shared';
import { Layers } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/empty-state';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { TOUCH } from './team-grid';
import { NO_FILTERS, type TeamChoices } from './team-url';

const ICON = <Layers className="size-6" strokeWidth={1.6} />;

/** Why the list has no row, and the way on. */
export function ListEmpty({
  projectId,
  data,
  choices,
  onChange,
}: {
  projectId: number;
  data: TeamTopicsDTO;
  choices: TeamChoices;
  onChange: (change: Partial<TeamChoices>) => void;
}) {
  const t = useT();
  if (data.totals.runs === 0) {
    return (
      <EmptyState
        icon={ICON}
        title={t('No runs in this release')}
        description={t('Create runs under a plan of the release, then hand them out here.')}
        action={
          <Button asChild className={TOUCH}>
            <Link href={routes.plans(projectId)}>{t('Go to Test plans')}</Link>
          </Button>
        }
      />
    );
  }
  const onlyView = choices.view === 'noTester' && data.totals.noTester === 0;
  if (onlyView) {
    const { overdue } = data.totals;
    return (
      <EmptyState
        icon={ICON}
        title={t('Every run has a tester')}
        description={
          overdue > 0
            ? t('{count} runs are still overdue.', { count: formatNumber(overdue) })
            : undefined
        }
        action={
          overdue > 0 ? (
            <Button
              variant="outline"
              className={TOUCH}
              onClick={() => onChange({ ...NO_FILTERS, view: 'overdue' })}
            >
              {t('Show overdue runs')}
            </Button>
          ) : undefined
        }
      />
    );
  }
  return (
    <EmptyState
      icon={ICON}
      title={t('No run matches')}
      description={t('Change or clear the filters to see the topics again.')}
      action={
        <Button variant="outline" className={TOUCH} onClick={() => onChange(NO_FILTERS)}>
          {t('Clear search and filters')}
        </Button>
      }
    />
  );
}
