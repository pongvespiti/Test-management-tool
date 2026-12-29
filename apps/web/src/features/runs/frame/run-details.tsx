'use client';

import type { RunDTO } from '@tmt/shared';
import { Repeat } from 'lucide-react';
import Link from 'next/link';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useProject } from '@/providers/project-provider';
import { Property } from '../run-ui';

/** Suite, run code, tested date, re-run of and the report document number. */
export function RunDetails({ run }: { run: RunDTO }) {
  const t = useT();
  const { projectId } = useProject();
  return (
    <dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-2">
      <Property label={t('Suite')}>{run.suite.name}</Property>
      <Property label={t('Test ID')}>{run.code}</Property>
      <Property label={t('Tested')}>{run.testedDate ? formatDate(run.testedDate) : '—'}</Property>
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
  );
}
