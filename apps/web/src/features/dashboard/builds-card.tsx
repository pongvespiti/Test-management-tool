'use client';

import { totalOf, type BuildSummaryDTO } from '@tmt/shared';
import { Package } from 'lucide-react';
import Link from 'next/link';
import { EmptyState } from '@/components/common/empty-state';
import { StackedProgress } from '@/components/common/stacked-progress';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { SectionCard } from '@/features/reports/report-ui';
import { useT, translateNow } from '@/lib/i18n';
import { routes, toQueryString } from '@/lib/routes';
import { pluralize } from '@/lib/format';

/** Results of every build of the release: one row per build, newest first. */
export function BuildsCard({
  projectId,
  releaseName,
  builds,
}: {
  projectId: number;
  releaseName: string;
  builds: BuildSummaryDTO[];
}) {
  const t = useT();
  return (
    <SectionCard
      title={t('Results by build')}
      subtitle={t('Runs tested on each application build of {releaseName}', { releaseName })}
      flush
    >
      {builds.length === 0 ? (
        <EmptyState
          compact
          icon={<Package className="size-6" strokeWidth={1.6} />}
          title={t('No builds yet')}
          description={t('Add builds on the Releases page, then choose one on each test run.')}
        />
      ) : (
        <Table className="min-w-[560px]">
          <TableHeader>
            <TableRow>
              <TableHead>{t('Build')}</TableHead>
              <TableHead className="w-[100px]">{t('Test runs')}</TableHead>
              <TableHead className="min-w-[230px]">{t('Results')}</TableHead>
              <TableHead className="w-[130px]">{t('Open defects')}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {builds.map((b) => (
              <TableRow key={b.build.id}>
                <TableCell className="font-mono text-sm font-semibold">{b.build.name}</TableCell>
                <TableCell>{b.runCount}</TableCell>
                <TableCell>
                  {totalOf(b.counts) === 0 ? (
                    <span className="text-sm text-muted-foreground">{t('Not tested yet')}</span>
                  ) : (
                    <StackedProgress counts={b.counts} showPercent showSummary />
                  )}
                </TableCell>
                <TableCell>
                  {b.openDefects === 0 ? (
                    <span className="text-muted-foreground">0</span>
                  ) : (
                    <Link
                      href={`${routes.defects(projectId)}${toQueryString({ build: b.build.id })}`}
                      className="font-semibold text-primary hover:underline"
                      aria-label={translateNow('{defects} found in {build}', {
                        defects: pluralize(b.openDefects, 'defect'),
                        build: b.build.name,
                      })}
                    >
                      {b.openDefects}
                    </Link>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </SectionCard>
  );
}
