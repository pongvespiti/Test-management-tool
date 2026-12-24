'use client';

import type { Ref } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Card } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { HEAD_ROW, TH } from '@/features/reports/report-ui';
import { formatDateTime, initials } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { historySupport, type PlanChange } from './app-plan-changes';
import { AppSupportPill } from './app-support-pill';

const CELL = 'py-3 whitespace-normal';

/** The changes of the app support, newest first, numbered as on the timeline (picture 5). */
export function AppChangeTable({
  changes,
  ref,
}: {
  changes: PlanChange[];
  ref?: Ref<HTMLDivElement>;
}) {
  const t = useT();
  return (
    <Card
      ref={ref}
      // "See all" of the change panel moves here.
      tabIndex={-1}
      role="region"
      aria-label={t('Changes of the plan')}
      className="gap-0 overflow-hidden py-0"
    >
      {changes.length === 0 ? (
        <p className="px-6 py-5 text-sm text-muted-foreground">{t('No changes yet')}</p>
      ) : (
        <Table className="min-w-[760px]">
          <TableHeader>
            <TableRow className={HEAD_ROW}>
              <TableHead className={cn(TH, 'w-16 pl-6')}>{t('No.')}</TableHead>
              <TableHead className={TH}>{t('Plan changed')}</TableHead>
              <TableHead className={TH}>{t('Reason')}</TableHead>
              <TableHead className={cn(TH, 'pr-6')}>{t('Date and person')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {changes.map(({ entry, no }) => (
              <TableRow key={entry.id}>
                <TableCell className={cn(CELL, 'pl-6 font-semibold')}>{no}</TableCell>
                <TableCell className={CELL}>
                  <span className="flex flex-wrap items-center gap-2">
                    {entry.before && (
                      <>
                        <AppSupportPill support={historySupport(entry.before)} />
                        <span aria-hidden className="text-muted-foreground">
                          →
                        </span>
                        <span className="sr-only">{t('to|app support')}</span>
                      </>
                    )}
                    <AppSupportPill support={historySupport(entry.after)} />
                  </span>
                </TableCell>
                <TableCell className={cn(CELL, 'text-sm [overflow-wrap:anywhere]')}>
                  {entry.reason ?? '—'}
                </TableCell>
                <TableCell className={cn(CELL, 'pr-6 text-sm')}>
                  <span className="flex flex-wrap items-center gap-x-2">
                    <Avatar aria-hidden className="size-6">
                      <AvatarFallback className="text-[11px] font-semibold">
                        {initials(entry.user?.displayName ?? '')}
                      </AvatarFallback>
                    </Avatar>
                    <span>{entry.user?.displayName ?? t('Unknown')}</span>
                    <span className="text-muted-foreground">{formatDateTime(entry.at)}</span>
                  </span>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
