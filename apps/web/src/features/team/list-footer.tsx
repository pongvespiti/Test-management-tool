'use client';

import type { TeamTopicsDTO } from '@tmt/shared';
import Link from 'next/link';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { formatNumber } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { routes } from '@/lib/routes';
import { RESULT_BAR_ORDER, RESULT_TONES } from '@/lib/status';
import { TOUCH } from './team-grid';

/** Sub topics without a run in the release shown, listed when asked. */
function SuitesWithoutRuns({
  projectId,
  suites,
}: {
  projectId: number;
  suites: TeamTopicsDTO['suitesWithoutRuns'];
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (suites.length === 0) return null;
  return (
    <div>
      <p className="flex flex-wrap items-center gap-x-2">
        <span>
          {t('{count} sub topics have no runs', { count: formatNumber(suites.length) })}
        </span>
        <Button
          variant="link"
          size="sm"
          className={`h-auto p-0 ${TOUCH}`}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          {open ? t('Hide list') : t('See list')}
        </Button>
      </p>
      {open && (
        <ul className="mt-1 divide-y" aria-label={t('Sub topics without runs')}>
          {suites.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-x-2 py-1.5">
              <span className="font-medium text-foreground">{s.topic}</span>
              <span>{s.name}</span>
            </li>
          ))}
          <li className="py-1.5">
            <Link href={routes.plans(projectId)} className="text-primary hover:underline">
              {t('Go to Test plans')}
            </Link>
          </li>
        </ul>
      )}
    </div>
  );
}

/** Result totals of the release shown, and what the numbers leave out. */
export function ListFooter({ projectId, data }: { projectId: number; data: TeamTopicsDTO }) {
  const t = useT();
  const { counts, total } = data.totals;
  return (
    <div className="flex flex-col gap-2 border-t px-4 py-3 text-[13px] text-muted-foreground">
      {total > 0 && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <b className="text-foreground">{t('All results')}</b>
          {RESULT_BAR_ORDER.map((s) => (
            <span key={s} className="inline-flex items-center gap-1.5">
              <span
                aria-hidden
                className="size-2.5 rounded-[3px] border"
                style={{ background: RESULT_TONES[s].bar }}
              />
              <b className="text-foreground tabular-nums">{formatNumber(counts[s])}</b>
              {s === 'untested' ? t('Untested') : RESULT_LABELS[s]}
            </span>
          ))}
        </p>
      )}
      {data.completedUntested > 0 && (
        <p>
          {t(
            'Untested includes {count} cases of completed plans; they are not counted as cases left',
            { count: formatNumber(data.completedUntested) },
          )}
        </p>
      )}
      <SuitesWithoutRuns projectId={projectId} suites={data.suitesWithoutRuns} />
    </div>
  );
}
