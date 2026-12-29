'use client';

import { envKey, pinnedEnv, type RunDTO } from '@tmt/shared';
import { Pencil } from 'lucide-react';
import { useRef, useState, type MutableRefObject } from 'react';
import { CopyButton } from '@/components/common/copy-button';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useProject } from '@/providers/project-provider';
import { useOptions } from '@/services/options';
import { useRunUnit } from '@/services/run-unit';
import { UnitBox } from './unit-box';
import { UnitEditor } from './unit-editor';
import type { UnitFormValues } from './unit-model';

/** The unit of a run and, under it, every environment value once; the pinned ones are marked. */
export function RunEnvironment({
  run,
  canChangeUnit,
  onRerun,
  onEdit,
  dirtyRef,
}: {
  run: RunDTO;
  /** The plan is open and the person records results. */
  canChangeUnit: boolean;
  onRerun?: () => void;
  /** Opens the run's edit form (where the environment values are changed). */
  onEdit?: () => void;
  /** Set while the unit editor holds changes: the page asks before it closes the panel. */
  dirtyRef: MutableRefObject<boolean>;
}) {
  const t = useT();
  const { projectId } = useProject();
  const query = useRunUnit(projectId, run.id);
  const unit = query.data;
  const limit = useOptions().data?.limits.maxEnvPins;
  /** The editor, with the unit as it was when it opened. */
  const [editing, setEditing] = useState<{
    unit: NonNullable<typeof unit>;
    initial: UnitFormValues;
  } | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const pinned = new Set(
    limit === undefined
      ? []
      : pinnedEnv(run.environment, run.suite.envPins, limit).map((e) => envKey(e.label)),
  );
  const all = run.environment.map((e) => `${e.label}: ${e.value}`).join('\n');

  /** The focus stays in the box: on the page itself the next key would record a result. */
  const closeEditor = () => {
    setEditing(null);
    boxRef.current?.focus();
    // A question that closed the editor still traps the focus now, and gives it away after this.
    setTimeout(() => boxRef.current?.focus());
  };

  return (
    <div className="flex min-w-0 flex-col gap-3">
      <div
        ref={boxRef}
        tabIndex={-1}
        role="group"
        aria-label={t('Unit tested')}
        data-unit-box
        className="min-w-0 outline-none"
      >
        {editing ? (
          <UnitEditor
            run={run}
            unit={editing.unit}
            initial={editing.initial}
            dirtyRef={dirtyRef}
            onClose={closeEditor}
          />
        ) : unit ? (
          <UnitBox
            run={run}
            unit={unit}
            canChange={canChangeUnit && !unit.planCompleted}
            onEdit={(initial) => setEditing({ unit, initial })}
            onRerun={onRerun}
          />
        ) : query.isError ? (
          <ErrorAlert
            title={t('Could not load the unit of this run')}
            error={query.error}
            onRetry={() => void query.refetch()}
          />
        ) : (
          <Spinner />
        )}
      </div>
      <Separator />
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="text-sm font-semibold">{t('Environment')}</h2>
        <span className="text-xs text-muted-foreground">
          {t(run.environment.length === 1 ? '{count} value' : '{count} values', {
            count: run.environment.length,
          })}
        </span>
        <span className="ml-auto flex items-center gap-1">
          {run.environment.length > 0 && <CopyButton value={all} label={t('Copy all values')} />}
          {onEdit && (
            <Button type="button" variant="outline" size="sm" onClick={onEdit}>
              <Pencil />
              {t('Edit environment')}
            </Button>
          )}
        </span>
      </div>
      {run.environment.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('No environment values recorded.')}</p>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">
            {t('● marks the values shown at the top of the page.')}
          </p>
          <dl className="m-0 flex min-w-0 flex-col">
            {run.environment.map((e, i) => (
              <div
                key={`${e.label}-${i}`}
                className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-2 border-b py-1.5 text-sm"
              >
                <dt className="min-w-0 [overflow-wrap:anywhere] text-muted-foreground">
                  {pinned.has(envKey(e.label)) && (
                    <>
                      <span aria-hidden>● </span>
                      <span className="sr-only">{t('Pinned')} </span>
                    </>
                  )}
                  {e.label}
                </dt>
                <dd className={cn('m-0 min-w-0 text-right font-semibold [overflow-wrap:anywhere]')}>
                  {e.value || '—'}
                </dd>
              </div>
            ))}
          </dl>
        </>
      )}
    </div>
  );
}
