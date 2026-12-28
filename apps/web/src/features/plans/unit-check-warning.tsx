'use client';

import { RUN_UNIT_CHECK_RUNS, type RunUnitCheckReason, type RunUnitCheckRunDTO } from '@tmt/shared';
import { useEffect, useRef, useState } from 'react';
import { MonoId } from '@/components/common/mono-id';
import { UNIT_STATES } from '@/features/runs/unit/unit-pill';
import { useT } from '@/lib/i18n';
import { useLoadUnitCheck } from '@/services/run-unit';

/** Reads the runs to name before a plan is completed; null = the page is gone meanwhile. */
export function useUnitCheck(projectId: number, planId: number) {
  const read = useLoadUnitCheck(projectId, planId);
  const [isLoading, setLoading] = useState(false);
  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);
  const load = async (): Promise<readonly RunUnitCheckRunDTO[] | null> => {
    setLoading(true);
    // It only warns: when it cannot be read, the plan can be completed as before.
    const runs = await read().then(
      (check) => check.runs,
      () => [],
    );
    if (!isMounted.current) return null;
    setLoading(false);
    return runs;
  };
  return { load, isLoading };
}

const reasonText = (reason: RunUnitCheckReason) =>
  reason === 'label' ? 'Develop or Final is not answered' : UNIT_STATES[reason].label;

/** The runs whose unit is open; it warns and never stops. */
export function UnitCheckWarning({ runs }: { runs: readonly RunUnitCheckRunDTO[] }) {
  const t = useT();
  if (runs.length === 0) return null;
  const more = runs.length - RUN_UNIT_CHECK_RUNS;
  return (
    <span className="flex flex-col gap-1 rounded-md border border-warning/40 p-3">
      <span className="font-semibold text-warning">{t('Units that are not settled')}</span>
      <span role="list" className="flex flex-col gap-0.5 text-foreground">
        {runs.slice(0, RUN_UNIT_CHECK_RUNS).map(({ runId, runCode, classCode, reason }) => (
          <span role="listitem" key={runId}>
            <MonoId className="font-semibold">{runCode}</MonoId>
            {classCode && (
              <>
                {' '}
                <MonoId>{classCode}</MonoId>
              </>
            )}
            : {t(reasonText(reason))}
          </span>
        ))}
        {more > 0 && <span role="listitem">{t('and {n} more|runs', { n: more })}</span>}
      </span>
      <span>
        {t('After completing, the unit cannot be read again until the plan is reopened.')}
        {runs.some((run) => run.reason === 'waiting') &&
          ` ${t('A lead or manager can still approve.')}`}
      </span>
    </span>
  );
}
