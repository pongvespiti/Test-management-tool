'use client';

import {
  catalogSpecKey,
  type CatalogChangedDetails,
  type CatalogControlPath,
  type CatalogSpecValue,
  type CatalogStaleModelCellDTO,
} from '@tmt/shared';
import { useMemo, useState } from 'react';
import { confirmAction } from '@/components/common/confirm-host';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { pluralize } from '@/lib/format';
import { translateNow } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { useSaveCatalogBulkSpecs } from '@/services/catalog-functions';
import {
  bulkCellKey,
  bulkPayload,
  planBulk,
  renewSnapshot,
  tickedWrites,
  type BulkChange,
  type BulkSnapshot,
} from './bulk-spec-model';
import { changedDetails } from './catalog-errors';

/** A cell somebody else changed, with what the person saw and wants. */
export type BulkStaleCell = CatalogStaleModelCellDTO &
  Pick<BulkChange, 'seen'> & { mine: CatalogSpecValue };

export interface BulkConflict {
  details: Partial<CatalogChangedDetails>;
  stale: BulkStaleCell[];
  /** Values the person was about to change, the stale ones included. */
  total: number;
}

/**
 * The state of the panel. `initial` is read once, when the panel opens: it is what the person saw.
 * Only a conflict renews it, on the way back to the check step.
 */
export function useBulkSpec({
  initial,
  inUse,
  paths,
  limit,
  onClose,
}: {
  initial: () => BulkSnapshot;
  /** The models in use now; says only which are gone, never what the person saw. */
  inUse: readonly { id: number }[];
  paths: readonly CatalogControlPath[];
  /** Most cells of one save. */
  limit: number;
  onClose: () => void;
}) {
  const [snapshot, setSnapshot] = useState(initial);
  const [step, setStep] = useState<'values' | 'check'>('values');
  const [picking, setPicking] = useState(true);
  const [chosen, setChosen] = useState<ReadonlySet<number>>(new Set());
  const [choices, setChoices] = useState<ReadonlyMap<string, CatalogSpecValue>>(new Map());
  const [unticked, setUnticked] = useState<ReadonlySet<string>>(new Set());
  const [reason, setReason] = useState('');
  const [conflict, setConflict] = useState<BulkConflict | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const save = useSaveCatalogBulkSpecs();

  /** Retired or deleted since the panel opened: the server refuses a save that names one. */
  const gone = useMemo(() => {
    const ids = new Set(inUse.map((m) => m.id));
    return snapshot.models.filter((m) => !ids.has(m.id));
  }, [snapshot, inUse]);
  /** In the order of the catalog, not of the ticks. */
  const functions = useMemo(
    () => snapshot.functions.filter((f) => chosen.has(f.id)),
    [snapshot, chosen],
  );
  const plan = useMemo(
    () =>
      planBulk(
        snapshot,
        functions.map((f) => f.id),
        paths,
        choices,
      ),
    [snapshot, functions, paths, choices],
  );
  const ticked = useMemo(() => tickedWrites(plan, unticked), [plan, unticked]);
  const sending = ticked.length + plan.same.length;

  const dirty = chosen.size > 0 || choices.size > 0 || reason.trim() !== '';

  const lost = translateNow('What you chose here is not saved and will be lost.');
  /** X, Escape, a press outside, Cancel and the Back button. */
  const requestClose = () => {
    if (save.isPending) return;
    if (!dirty) return onClose();
    confirmAction({
      title: translateNow('Close without saving?'),
      message: lost,
      confirmLabel: translateNow('Close without saving'),
      cancelLabel: translateNow('Keep editing'),
      onConfirm: onClose,
    });
  };
  useLeaveGuard(dirty, { message: lost, onBack: requestClose });

  const goTo = (next: 'values' | 'check') => {
    setFailure(null);
    setStep(next);
  };

  const leaveOutGone = () => {
    const ids = new Set(gone.map((m) => m.id));
    setSnapshot({ ...snapshot, models: snapshot.models.filter((m) => !ids.has(m.id)) });
    setFailure(null);
  };

  /** A changed value asks for a new check, so nothing stays unticked. */
  const changeChoices = (change: (next: Map<string, CatalogSpecValue>) => void) => {
    const next = new Map(choices);
    change(next);
    setChoices(next);
    setUnticked(new Set());
  };

  const toggleFunction = (functionId: number, on: boolean) => {
    const next = new Set(chosen);
    if (on) next.add(functionId);
    else next.delete(functionId);
    setChosen(next);
    if (!on)
      changeChoices((map) => paths.forEach((p) => map.delete(catalogSpecKey(functionId, p))));
  };

  const choose = (functionId: number, path: CatalogControlPath, value: CatalogSpecValue | null) =>
    changeChoices((map) => {
      const key = catalogSpecKey(functionId, path);
      if (value) map.set(key, value);
      else map.delete(key);
    });

  const copyToOthers = (functionId: number) =>
    changeChoices((map) => {
      for (const path of paths) {
        const value = choices.get(catalogSpecKey(functionId, path));
        for (const other of functions) {
          const key = catalogSpecKey(other.id, path);
          if (value) map.set(key, value);
          else map.delete(key);
        }
      }
    });

  const tick = (cells: readonly BulkChange[], on: boolean) => {
    const next = new Set(unticked);
    for (const cell of cells) {
      if (on) next.delete(bulkCellKey(cell));
      else next.add(bulkCellKey(cell));
    }
    setUnticked(next);
  };

  const submit = async () => {
    const changes = bulkPayload(plan, unticked);
    if (ticked.length === 0 || changes.length > limit || gone.length > 0) return;
    setFailure(null);
    try {
      const result = await save.mutateAsync({ changes, reason: reason.trim() });
      onClose();
      notifySuccess(
        translateNow('Spec of {models} saved.', { models: pluralize(result.models, 'model') }),
        translateNow('{values} changed. See them in the History tab of each model.', {
          values: pluralize(result.values, 'value'),
        }),
      );
    } catch (error) {
      const details = changedDetails(error);
      if (!details?.modelCells?.length) return setFailure(error);
      const sent = new Map(changes.map((c) => [bulkCellKey(c), c]));
      const stale = details.modelCells.flatMap((cell) => {
        const mine = sent.get(bulkCellKey(cell));
        return mine ? [{ ...cell, seen: mine.seen, mine: mine.value }] : [];
      });
      const yours = new Set([...ticked, ...stale].map(bulkCellKey));
      setConflict({ details, stale, total: yours.size });
    }
  };

  const checkAgain = () => {
    if (!conflict) return;
    setSnapshot(renewSnapshot(snapshot, conflict.stale));
    // What somebody else changed is shown ticked again.
    tick(conflict.stale, true);
    setConflict(null);
    goTo('check');
  };

  return {
    snapshot,
    gone,
    leaveOutGone,
    step,
    picking,
    setPicking,
    functions,
    chosen,
    choices,
    unticked,
    reason,
    setReason,
    plan,
    ticked,
    sending,
    limit,
    overLimit: sending > limit,
    conflict,
    failure,
    saving: save.isPending,
    requestClose,
    close: onClose,
    goTo,
    toggleFunction,
    choose,
    copyToOthers,
    tick,
    submit,
    checkAgain,
  };
}

export type BulkSpec = ReturnType<typeof useBulkSpec>;
