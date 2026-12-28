'use client';

import {
  serverContext,
  serverEffect,
  type AppVersionDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerValueDTO,
  type CatalogStaleServerValueDTO,
  type ServerModel,
} from '@tmt/shared';
import { useMemo, useState } from 'react';
import { useCloseGuard } from '@/hooks/use-close-guard';
import { translateNow } from '@/lib/i18n';
import { notifySuccess } from '@/lib/notify';
import { storageGet, storageSet } from '@/lib/storage';
import { useAuth } from '@/providers/auth-provider';
import { useSaveServerValues } from '@/services/catalog-server';
import { staleServerValues } from '../catalog-errors';
import {
  EMPTY_SERVER_DRAFT,
  isStale,
  keepMine,
  parseServerDraft,
  serializeServerDraft,
  serverDraftKey,
  serverDraftState,
  setAllClasses,
  setServerChoice,
  takeTheirs,
  toSaveInput,
  toServerChange,
  withoutSettled,
  type ServerChoice,
  type ServerDraft,
  type ServerRef,
} from './server-draft-model';

/** What the panel needs of a model: the model page and Function support both have it. */
export interface ServerEditModel extends ServerModel {
  id: number;
  code: string;
}

/**
 * Editing one feature of one model: the draft (kept in this browser per person, model and feature),
 * what a save would change, Save, and the answer to "somebody else saved first".
 */
export function useServerEdit({
  model,
  feature,
  values,
  versions,
  onClose,
}: {
  model: ServerEditModel;
  feature: CatalogServerFeatureRefDTO;
  /** Stored now, of this model and feature only. */
  values: readonly CatalogServerValueDTO[];
  versions: readonly AppVersionDTO[];
  onClose: () => void;
}) {
  const storageKey = serverDraftKey(useAuth().user?.id ?? 0, model.id, feature.id);
  const [kept, setKept] = useState<ServerDraft>(() => parseServerDraft(storageGet(storageKey)));
  const draft = useMemo(() => withoutSettled(kept, values), [kept, values]);
  /** The draft came from an earlier visit; until it is discarded. */
  const [restored, setRestored] = useState(() => serializeServerDraft(draft) !== null);
  const [stale, setConflict] = useState<CatalogStaleServerValueDTO[] | null>(null);
  /** A line that has their value, or was changed from it, needs no answer. */
  const open =
    stale?.filter((s) =>
      draft.entries.some((e) => isStale(e, [s]) && e.seen !== (s.value?.updatedAt ?? null)),
    ) ?? [];
  const conflict = open.length > 0 ? open : null;
  const [failure, setFailure] = useState<unknown>(null);
  const save = useSaveServerValues();
  const state = useMemo(
    () => serverDraftState(draft, model, values, versions),
    [draft, model, values, versions],
  );
  const effect = useMemo(
    () =>
      serverEffect(
        model,
        feature.id,
        values,
        state.ready.map((e) => toServerChange(e, feature.id)),
        versions,
        serverContext(versions),
      ),
    [model, feature.id, values, state.ready, versions],
  );
  const changed = serializeServerDraft(draft) !== null;
  const requestClose = useCloseGuard({
    changed,
    saving: save.isPending,
    message: translateNow(
      'Your changes are not saved. This browser keeps them until you save or discard them.',
    ),
    onClose: () => {
      // Lines that are settled must not come back when the value changes once more.
      if (!changed) storageSet(storageKey, null);
      onClose();
    },
  });

  const keep = (next: ServerDraft) => {
    setKept(next);
    storageSet(storageKey, serializeServerDraft(next));
  };
  const discard = () => {
    keep(EMPTY_SERVER_DRAFT);
    setRestored(false);
    setConflict(null);
    setFailure(null);
  };
  const submit = async () => {
    setFailure(null);
    try {
      await save.mutateAsync(toSaveInput(state.ready, feature.id, draft.reason));
      discard();
      notifySuccess(
        translateNow('{feature} of {code} saved.', { feature: feature.name, code: model.code }),
      );
      onClose();
    } catch (error) {
      const changedValues = staleServerValues(error);
      if (changedValues) setConflict(changedValues);
      else setFailure(error);
    }
  };

  return {
    draft,
    ...state,
    effect,
    changed,
    restored,
    conflict,
    failure,
    saving: save.isPending,
    canSave: state.ready.length > 0 && state.unfinished.length === 0 && !conflict,
    choose: (ref: ServerRef, choice: ServerChoice) =>
      keep(setServerChoice(draft, values, ref, choice)),
    chooseAll: (choice: ServerChoice) => keep(setAllClasses(draft, values, model, choice)),
    setReason: (reason: string) => keep({ ...draft, reason }),
    discard,
    submit,
    requestClose,
    keepMine: () => {
      keep(keepMine(draft, conflict ?? []));
      setConflict(null);
    },
    takeTheirs: () => {
      keep(takeTheirs(draft, conflict ?? []));
      setConflict(null);
    },
  };
}

export type ServerEdit = ReturnType<typeof useServerEdit>;
