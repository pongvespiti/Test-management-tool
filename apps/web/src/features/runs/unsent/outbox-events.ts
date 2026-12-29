/** What the queue does with the server and the cached lists. */
import type { QueryClient } from '@tanstack/react-query';
import { translateNow } from '@/lib/i18n';
import { RESULT_LABELS } from '@/lib/labels';
import { notifyError, notifyInfo } from '@/lib/notify';
import { fetchSessionUserId } from '@/services/auth';
import { qk } from '@/services/keys';
import { applySavedResult, refreshAfterUndo, sendResult, undoResults } from '@/services/runs';
import type { OutboxEvents } from './outbox';

export const eventsFor = (qc: QueryClient): OutboxEvents => ({
  sessionUserId: fetchSessionUserId,
  send: (entry, body) => sendResult(entry.projectId, entry.runCaseId, body),
  onSaved: (entry, saved) => applySavedResult(qc, entry.projectId, saved),
  undo: (entry, resultId) =>
    undoResults(entry.projectId, entry.runId, { resultIds: [resultId], savedBy: entry.userId }),
  onUndone: (entry) => {
    notifyInfo(translateNow('{displayId}: save undone', { displayId: entry.displayId }));
    return refreshAfterUndo(qc, entry.projectId);
  },
  onUndoRefused: (entry, err) => {
    const title = translateNow('Could not undo {displayId}', { displayId: entry.displayId });
    notifyError(err ?? new Error(translateNow('Something was recorded on top of it.')), title);
    void refreshAfterUndo(qc, entry.projectId);
  },
  onStale: (entry) => {
    void qc.invalidateQueries({ queryKey: qk.runCases(entry.projectId, entry.runId) });
    void qc.invalidateQueries({ queryKey: qk.runCase(entry.projectId, entry.runCaseId) });
    void qc.invalidateQueries({ queryKey: qk.run(entry.projectId, entry.runId), exact: true });
  },
  onSameAnswer: ({ theirs, displayId }) =>
    notifyInfo(
      translateNow('{name} already recorded {status} for {displayId}.', {
        name: theirs?.executedBy?.displayName ?? translateNow('Somebody'),
        status: theirs ? RESULT_LABELS[theirs.status] : '',
        displayId,
      }),
    ),
});
