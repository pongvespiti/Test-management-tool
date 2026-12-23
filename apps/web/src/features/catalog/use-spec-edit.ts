'use client';

import {
  catalogSpecMap,
  type CatalogChangedDetails,
  type CatalogControlPath,
  type CatalogModelDetailDTO,
  type CatalogModelSpecsDTO,
  type CatalogSpecValue,
} from '@tmt/shared';
import { useMemo, useState } from 'react';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { translateNow } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { storageGet, storageSet } from '@/lib/storage';
import { useAuth } from '@/providers/auth-provider';
import { useSaveCatalogSpecs } from '@/services/catalog-functions';
import { changedDetails } from './catalog-errors';
import {
  chooseSpecValue,
  parseSpecDraft,
  pendingSpecChanges,
  rebaseSpecDraft,
  serializeSpecDraft,
  specDraftKey,
  staleSpecCells,
  toSpecDraft,
  type DraftCell,
  type SpecDraft,
} from './spec-draft-model';

/**
 * Editing the spec of one model: the draft (kept in this browser per person and model), Save, and
 * the answer to "somebody else saved first".
 */
export function useSpecEdit(
  model: CatalogModelDetailDTO,
  data: CatalogModelSpecsDTO,
  canEdit: boolean,
) {
  const storageKey = specDraftKey(useAuth().user?.id ?? 0, model.id);
  const [draft, setDraft] = useState<SpecDraft>(() => parseSpecDraft(storageGet(storageKey)));
  const [started, setStarted] = useState(() => draft.size > 0);
  const [conflict, setConflict] = useState<Partial<CatalogChangedDetails> | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const save = useSaveCatalogSpecs(model.id);
  const stored = useMemo(() => catalogSpecMap(data.specs), [data.specs]);
  const pending = useMemo(() => pendingSpecChanges(draft, data, stored), [draft, data, stored]);
  const editing = canEdit && started;
  useLeaveGuard(editing && pending.length > 0, {
    message: translateNow(
      'Your changes are not saved. This browser keeps them until you save or cancel them.',
    ),
  });

  const keep = (next: SpecDraft) => {
    setDraft(next);
    storageSet(storageKey, serializeSpecDraft(next));
  };
  const stop = () => {
    keep(new Map());
    setStarted(false);
    setConflict(null);
    setFailure(null);
  };

  const send = async (changes: DraftCell[]) => {
    setFailure(null);
    setConflict(null);
    if (changes.length === 0) return stop();
    try {
      await save.mutateAsync({ changes });
      stop();
      notifySuccess(translateNow('Spec of {code} saved.', { code: model.code }));
    } catch (error) {
      const changed = changedDetails(error);
      if (changed) setConflict(changed);
      else setFailure(error);
    }
  };

  return {
    editing,
    stored,
    /** The changes by cell. */
    pending: toSpecDraft(pending),
    count: pending.length,
    conflict,
    failure,
    saving: save.isPending,
    /** Cells that are not as the person saw them; what "Show the new value" lists. */
    stale: conflict ? staleSpecCells(pending, stored) : [],
    start: () => setStarted(true),
    cancel: stop,
    choose: (functionId: number, path: CatalogControlPath, value: CatalogSpecValue) =>
      keep(chooseSpecValue(draft, stored, functionId, path, value)),
    save: () => send(pending),
    saveMineAgain: () => {
      const mine = rebaseSpecDraft(pending, stored).filter((c) => c.value !== c.seen);
      keep(toSpecDraft(mine));
      return send(mine);
    },
  };
}

export type SpecEdit = ReturnType<typeof useSpecEdit>;
