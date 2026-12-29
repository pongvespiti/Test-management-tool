'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { translateNow } from '@/lib/i18n';
import { dismissNotice, notifyError, notifySuccess, notifyUndo, notifyWarning } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useOptions } from '@/services/options';
import { refreshAfterUndo, restoreRunCaseRow, undoResults } from '@/services/runs';
import type { DraftStore } from './drafts';
import type { UndoOffer } from './unsent/outbox';
import { useOutbox, useOutboxSnapshot } from './unsent/outbox-provider';

/** One toast each, so that only the last thing done is offered. */
const SAVE_TOAST = 'undo-save';
const BULK_TOAST = 'undo-bulk';

/** How long the Undo button shows; 0 = no Undo (also until the options arrive). */
const useUndoMillis = () => (useOptions().data?.resultUndoSeconds ?? 0) * 1000;

/**
 * Offers to undo the last Save and next of this run. It lives with the page, so it stays when the
 * next case opens. Undone, the case opens again with what was typed as an unsaved draft.
 */
export function useUndoSave({
  projectId,
  runId,
  store,
  onRestored,
}: {
  projectId: number;
  runId: number;
  store: DraftStore;
  onRestored: (runCaseId: number) => void;
}) {
  const qc = useQueryClient();
  const outbox = useOutbox();
  const { offer } = useOutboxSnapshot();
  const millis = useUndoMillis();
  const shown = useRef<string | null>(null);

  const undo = useCallback(
    (taken: UndoOffer) => {
      const step = outbox.undo(taken);
      if (step === 'gone') {
        notifyWarning(translateNow('This result can no longer be undone here'));
        return;
      }
      // The row first: a draft equal to the undone result would not count as unsaved.
      if (step === 'sent' && taken.previous) restoreRunCaseRow(qc, projectId, taken.previous);
      store.set(taken.runCaseId, { ...taken.save.draft, seen: taken.save.seen });
      onRestored(taken.runCaseId);
      // Done only when nothing was sent; else the outbox says so once the server has answered.
      const said = { displayId: taken.displayId };
      if (step === 'removed') notifySuccess(translateNow('{displayId}: save undone', said));
      else if (step === 'pending')
        notifyWarning(translateNow('{displayId}: undone once the server answers', said));
    },
    [outbox, qc, projectId, store, onRestored],
  );

  useEffect(() => {
    if (!offer || offer.runId !== runId) {
      if (shown.current !== null) dismissNotice(SAVE_TOAST);
      shown.current = null;
      return;
    }
    const left = offer.at + millis - Date.now();
    if (shown.current === offer.key || millis === 0 || left <= 0) return;
    shown.current = offer.key;
    dismissNotice(BULK_TOAST);
    notifyUndo(
      SAVE_TOAST,
      translateNow('{displayId} saved', { displayId: offer.displayId }),
      () => undo(offer),
      left,
    );
  }, [offer, runId, millis, undo]);

  // Left the run: the button would act on a page that is gone.
  useEffect(() => () => dismissNotice(SAVE_TOAST), []);
}

/**
 * The same offer after a bulk result. Returns what shows it: false when there is nothing to offer,
 * so that the caller shows its own message.
 */
export function useOfferBulkUndo(projectId: number, runId: number) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const millis = useUndoMillis();

  return (resultIds: number[], message: string, description?: string): boolean => {
    if (millis === 0 || resultIds.length === 0) return false;
    const undo = async () => {
      try {
        const res = await undoResults(projectId, runId, { resultIds, savedBy: user?.id });
        await refreshAfterUndo(qc, projectId);
        if (res.skipped.length > 0) {
          notifyWarning(
            translateNow('Not undone, something was recorded on top: {cases}', {
              cases: res.skipped.map((s) => s.displayId).join(', '),
            }),
          );
        } else notifySuccess(translateNow('Results undone'));
      } catch (err) {
        notifyError(err, 'Could not undo the results');
      }
    };
    dismissNotice(SAVE_TOAST);
    notifyUndo(BULK_TOAST, message, () => void undo(), millis, description);
    return true;
  };
}
