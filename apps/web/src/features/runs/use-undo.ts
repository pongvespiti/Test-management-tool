'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';
import { translateNow } from '@/lib/i18n';
import { notifyError, notifySuccess, notifyWarning } from '@/lib/notify';
import { useAuth } from '@/providers/auth-provider';
import { useOptions } from '@/services/options';
import { refreshAfterUndo, restoreRunCaseRow, undoResults } from '@/services/runs';
import type { DraftStore } from './drafts';
import { useUndoOffer, type UndoOffered } from './frame/undo-offer';
import type { UndoOffer } from './unsent/outbox';
import { useOutbox, useOutboxSnapshot } from './unsent/outbox-provider';
import { failureKind } from './unsent/unsent-model';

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
  const bar = useUndoOffer();
  const show = bar?.offer;
  const clear = bar?.clear;

  const undo = useCallback(
    (taken: UndoOffer) => {
      const step = outbox.undo(taken);
      if (step === 'gone') {
        notifyWarning(translateNow('This result can no longer be undone here'));
        return;
      }
      // The row first: a draft equal to the undone result would not count as unsaved.
      if (step === 'sent' && taken.previous) restoreRunCaseRow(qc, projectId, taken.previous);
      // Something typed on the case since that save is the newer text: it stays.
      const since = store.get(taken.runCaseId);
      const draft = since?.seen !== undefined ? since : taken.save.draft;
      store.set(taken.runCaseId, { ...draft, seen: taken.save.seen });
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
      if (shown.current !== null) clear?.('save');
      shown.current = null;
      return;
    }
    const left = offer.at + millis - Date.now();
    if (shown.current === offer.key || millis === 0 || left <= 0) return;
    shown.current = offer.key;
    show?.({
      kind: 'save',
      message: translateNow('{displayId} saved', { displayId: offer.displayId }),
      onUndo: () => {
        clear?.('save');
        undo(offer);
      },
      millis: left,
    });
  }, [offer, runId, millis, undo, show, clear]);
}

/**
 * The same offer after a bulk result. Returns what shows it: false when there is nothing to offer,
 * so that the caller shows its own message.
 */
export function useOfferBulkUndo(projectId: number, runId: number) {
  const qc = useQueryClient();
  const { user } = useAuth();
  const millis = useUndoMillis();
  const bar = useUndoOffer();

  return (resultIds: number[], message: string, description?: string): boolean => {
    if (!bar || millis === 0 || resultIds.length === 0) return false;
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
        // No answer (or a new sign-in needed): the button stays, asking twice does no harm.
        const kind = failureKind(err);
        if (kind === 'retry' || kind === 'auth') bar.offerAgain(offered);
      }
    };
    const offered: UndoOffered = {
      kind: 'bulk',
      message: description ? `${message} ${description}` : message,
      onUndo: () => {
        bar.clear('bulk');
        void undo();
      },
      millis,
    };
    bar.offer(offered);
    return true;
  };
}
