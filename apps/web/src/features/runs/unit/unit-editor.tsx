'use client';

import { CATALOG_ID_PLACES, type RunDTO, type RunUnitDTO } from '@tmt/shared';
import { useEffect, useRef, useState, type RefObject } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { ErrorAlert } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { ChangedNotice } from '@/features/catalog/changed-notice';
import { PLACE_NAMES } from '@/features/catalog/set-text';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { translateNow, useT, type TFunction } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useProject } from '@/providers/project-provider';
import { useRemoveRunUnit, useSaveRunUnit } from '@/services/run-unit';
import { RecordChangedNotice } from './record-changed-notice';
import { unitChange } from './unit-change';
import { changedUnit, isRecordChanged } from './unit-errors';
import { ChangedRows, UnitFields } from './unit-fields';
import {
  changedRows,
  environmentValues,
  isRequest,
  isUnitChanged,
  type UnitFormValues,
} from './unit-model';
import { testOf } from './unit-text';
import { useUnitForm } from './use-unit-form';

/** What somebody else saved, for "Show the new value". */
function savedValues(unit: RunUnitDTO, t: TFunction) {
  const { class: cls, reading } = unit;
  return [
    { label: t('Class'), value: cls?.code ?? t('No unit') },
    ...CATALOG_ID_PLACES.map((place) => ({
      label: t(PLACE_NAMES[place]),
      value: reading?.ids[place] || t('Not read|id'),
    })),
  ];
}

/** Records or changes the unit of a run, in the place of its state (pictures 10 and 10c). */
export function UnitEditor({
  run,
  unit,
  initial,
  dirtyRef,
  onClose,
}: {
  run: RunDTO;
  /** The unit as it was when this opened. */
  unit: RunUnitDTO;
  initial: UnitFormValues;
  /** Tells the row around it whether closing would lose something. */
  dirtyRef: RefObject<boolean>;
  onClose: () => void;
}) {
  const t = useT();
  const { projectId } = useProject();
  /** The unit the person has seen: a save of somebody else is answered with 409 against it. */
  const [seen, setSeen] = useState(unit);
  const [error, setError] = useState<unknown>(null);
  /** What was refused was the removal, so "Apply mine again" removes, and saves nothing. */
  const [isRemoval, setRemoval] = useState(false);
  const save = useSaveRunUnit(projectId, run.id);
  const remove = useRemoveRunUnit(projectId, run.id);
  const form = useUnitForm({ initial, unit: seen, test: testOf(run) });
  const { values, resolution } = form;
  const busy = save.isPending || remove.isPending;
  const changed = isUnitChanged(values, initial);
  const conflict = changedUnit(error);
  const requestClose = useCloseGuard({ changed: changed && !busy, saving: busy, onClose });

  useEffect(() => {
    dirtyRef.current = changed;
    return () => {
      dirtyRef.current = false;
    };
  }, [dirtyRef, changed]);
  const boxRef = useRef<HTMLFormElement>(null);
  useEffect(() => boxRef.current?.focus(), []);

  const submit = async (updatedAt: string | null) => {
    const input = await form.check();
    if (!input) return;
    setError(null);
    setRemoval(false);
    try {
      await save.mutateAsync({ unit: input, updatedAt });
      notifySuccess(
        isRequest(resolution)
          ? translateNow('Unit of {run} saved and sent for approval.', { run: run.code })
          : translateNow('Unit of {run} saved.', { run: run.code }),
      );
      onClose();
    } catch (failure) {
      setError(failure);
    }
  };
  const removeUnit = async (updatedAt: string) => {
    setError(null);
    setRemoval(true);
    try {
      await remove.mutateAsync(updatedAt);
      notifySuccess(translateNow('Unit of {run} removed.', { run: run.code }));
      onClose();
    } catch (failure) {
      setError(failure);
    }
  };
  const applyMine = () => {
    if (!conflict) return;
    setSeen(conflict);
    if (!isRemoval) void submit(conflict.updatedAt);
    // Somebody else removed it meanwhile: there is nothing left to remove.
    else if (conflict.updatedAt === null) onClose();
    else void removeUnit(conflict.updatedAt);
  };
  const askToRemove = () =>
    confirmAction({
      title: translateNow('Remove the unit of {run}?', { run: run.code }),
      message: (
        <span className="flex flex-col gap-2">
          <span>{translateNow('Use this when the run tested no AC unit.')}</span>
          {seen.state === 'waiting' && (
            <span>
              {translateNow('Its request is withdrawn, unless another run belongs to it.')}
            </span>
          )}
          <ChangedRows rows={changedRows(run.environment, seen, null)} />
        </span>
      ),
      confirmLabel: 'Remove unit',
      danger: true,
      onConfirm: () => removeUnit(seen.updatedAt!),
    });

  const { fromEnvironment } = seen;
  const offered = fromEnvironment && environmentValues(fromEnvironment);
  const canFill = offered !== null && (offered.classId !== null || offered.choice !== null);
  return (
    <form
      ref={boxRef}
      tabIndex={-1}
      noValidate
      data-unit-editor
      aria-busy={busy}
      aria-label={t('Environment: unit tested')}
      className="flex min-w-0 flex-col gap-4 outline-none"
      onKeyDown={(e) => {
        // One level of Esc: the editor, which asks when something was typed.
        if (e.key !== 'Escape' || e.defaultPrevented) return;
        e.preventDefault();
        requestClose();
      }}
      onSubmit={(e) => {
        e.preventDefault();
        if (!busy && !conflict) void submit(seen.updatedAt);
      }}
    >
      <h3 className="text-sm font-semibold">{t('Environment: unit tested')}</h3>
      {canFill && !changed && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
          {t('From the environment: {values}', {
            values: [fromEnvironment!.classCode, ...Object.values(fromEnvironment!.ids)]
              .filter(Boolean)
              .join(', '),
          })}
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => form.form.reset(offered!, { keepDefaultValues: true })}
          >
            {t('Fill in|unit')}
          </Button>
        </p>
      )}
      <UnitFields
        unit={form}
        layout="page"
        runId={run.id}
        environment={run.environment}
        envEntries={seen.envEntries}
        hasTestDate={run.testedDate !== null}
      />
      {conflict ? (
        <ChangedNotice
          details={unitChange(seen, conflict)}
          newValues={savedValues(conflict, t)}
          busy={busy}
          onApply={conflict.planCompleted ? undefined : applyMine}
        />
      ) : isRecordChanged(error) ? (
        <RecordChangedNotice />
      ) : (
        <ErrorAlert title={t('Could not save the unit')} error={error} />
      )}
      <div className="flex flex-wrap items-center gap-3">
        {seen.updatedAt !== null && (
          <Button type="button" variant="ghost" disabled={busy} onClick={askToRemove}>
            {t('Remove unit')}
          </Button>
        )}
        {isRequest(resolution) && (
          <p className="text-[13px] text-muted-foreground">
            {t('A lead or manager checks it. You can keep testing.')}
          </p>
        )}
        <span className="ml-auto flex flex-wrap gap-3">
          <Button type="button" variant="outline" disabled={busy} onClick={requestClose}>
            {t('Cancel')}
          </Button>
          <Button
            type="submit"
            loading={busy && !conflict}
            disabled={conflict !== null || values.modelId === null || form.isLoading}
          >
            {isRequest(resolution) ? t('Save and send for approval') : t('Save')}
          </Button>
        </span>
      </div>
    </form>
  );
}
