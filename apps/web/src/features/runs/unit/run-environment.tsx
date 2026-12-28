'use client';

import type { RunDTO } from '@tmt/shared';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { useRef, useState } from 'react';
import { EnvGrid } from '@/components/common/env-grid';
import { ErrorAlert, Spinner } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { Separator } from '@/components/ui/separator';
import { askToClose } from '@/hooks/use-close-guard';
import { useT } from '@/lib/i18n';
import { storageGet, storageSet } from '@/lib/storage';
import { useProject } from '@/providers/project-provider';
import { useRunUnit } from '@/services/run-unit';
import { UnitBox, UnitLabelPill } from './unit-box';
import { UnitEditor } from './unit-editor';
import type { UnitFormValues } from './unit-model';
import { UnitPill } from './unit-pill';

const ENV_OPEN_KEY = 'tmt:run-env-open';

/** The unit and the environment of a run, folded into one row; remembered per browser. */
export function RunEnvironment({
  run,
  canChangeUnit,
  onRerun,
}: {
  run: RunDTO;
  /** The plan is open and the person records results. */
  canChangeUnit: boolean;
  onRerun?: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  const query = useRunUnit(projectId, run.id);
  const unit = query.data;
  const [isOpen, setOpen] = useState(() => storageGet(ENV_OPEN_KEY) === '1');
  /** The editor, with the unit as it was when it opened. */
  const [editing, setEditing] = useState<{
    unit: NonNullable<typeof unit>;
    initial: UnitFormValues;
  } | null>(null);
  const isDirty = useRef(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const summary = run.environment
    .filter((e) => e.value.trim() !== '')
    .map((e) => `${e.label} ${e.value}`)
    .join(' · ');

  const show = (next: boolean) => {
    setOpen(next);
    if (!next) setEditing(null);
    storageSet(ENV_OPEN_KEY, next ? '1' : null);
  };
  const toggle = () => {
    if (isOpen && isDirty.current) askToClose(() => show(false));
    else show(!isOpen);
  };
  /** The focus stays in the box: on the page itself the next key would record a result. */
  const closeEditor = () => {
    setEditing(null);
    boxRef.current?.focus();
    // A question that closed the editor still traps the focus now, and gives it away after this.
    setTimeout(() => boxRef.current?.focus());
  };

  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-expanded={isOpen}
        aria-controls="run-env"
        className="flex w-full min-w-0 items-center gap-2 rounded-sm text-left focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:outline-none"
      >
        {isOpen ? (
          <ChevronDown className="size-4 shrink-0" aria-hidden />
        ) : (
          <ChevronRight className="size-4 shrink-0" aria-hidden />
        )}
        <span className="shrink-0 text-sm font-semibold">{t('Environment')}</span>
        {!isOpen && unit?.class && (
          <span className="flex min-w-0 shrink-0 flex-wrap items-center gap-2 max-sm:shrink">
            <MonoId className="text-sm">{unit.reading?.classCode ?? unit.class.code}</MonoId>
            <UnitLabelPill unit={unit} />
            <UnitPill state={unit.state} />
          </span>
        )}
        {/* Open, the box says it all; the editor has no state of its own. */}
        {editing?.unit.class && <UnitPill state={editing.unit.state} />}
        <span className="shrink-0 text-xs text-muted-foreground">
          {t(run.environment.length === 1 ? '{count} value' : '{count} values', {
            count: run.environment.length,
          })}
        </span>
        {!isOpen && summary && (
          <span className="min-w-0 truncate text-xs text-muted-foreground">· {summary}</span>
        )}
      </button>
      {isOpen && (
        <div id="run-env" className="flex flex-col gap-4 pt-3">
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
                dirtyRef={isDirty}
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
          <EnvGrid entries={run.environment} />
        </div>
      )}
    </>
  );
}
