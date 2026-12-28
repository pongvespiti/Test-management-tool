'use client';

import { Button } from '@/components/ui/button';
import { SectionCard } from '@/features/reports/report-ui';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import type { HandOut } from './team-model';

const ROW = 'flex flex-wrap items-center gap-2 py-2';

/** Runs without a tester, and the suites that have no run yet, which only this card shows. */
export function NotHandedOutCard({
  handOut,
  onShowRuns,
}: {
  handOut: HandOut;
  /** Shows the runs without a tester in the list above. */
  onShowRuns: () => void;
}) {
  const t = useT();
  const { runs, suitesWithoutRuns } = handOut;
  const count = handOut.count ?? 0;
  if (count === 0 && suitesWithoutRuns.length === 0) return null;
  return (
    <SectionCard
      title={t('Not handed out yet')}
      subtitle={t('Runs without a tester, and suites that have no run in this release.')}
      actions={
        <span className="text-[13px] text-muted-foreground">
          {[
            count > 0 && t('{runs} without a tester', { runs: pluralize(count, 'run') }),
            suitesWithoutRuns.length > 0 &&
              t('{suites} without a run', { suites: pluralize(suitesWithoutRuns.length, 'suite') }),
          ]
            .filter(Boolean)
            .join(' · ')}
        </span>
      }
    >
      <ul className="flex flex-col divide-y px-5 text-sm" aria-label={t('Not handed out')}>
        {count > 0 && runs.length === 0 && (
          <li className={ROW}>
            <span>{t('{runs} without a tester', { runs: pluralize(count, 'run') })}</span>
            <Button size="sm" variant="outline" onClick={onShowRuns}>
              {t('Show them')}
            </Button>
          </li>
        )}
        {runs.map(({ topic, suite, run }) => (
          <li key={run.id} className={ROW}>
            <span className="font-medium">{topic}</span>
            <span className="text-muted-foreground">
              {suite} · {run.code}
            </span>
          </li>
        ))}
        {suitesWithoutRuns.map((s) => (
          <li key={`s${s.id}`} className={ROW}>
            <span className="font-medium">{s.topic}</span>
            <span className="text-muted-foreground">
              {t('{name} · no run yet', { name: s.name })}
            </span>
          </li>
        ))}
      </ul>
    </SectionCard>
  );
}
