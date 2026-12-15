'use client';

import type { SessionStatus } from '@tmt/shared';
import { translateNow } from '@/lib/i18n';
import { notifyError, notifySuccess } from '@/lib/notify';
import { useSessionAction, type SessionAction } from '@/services/sessions';

/** Button text (English) and the word for the toast of each step of a session. */
export const SESSION_ACTION_TEXT: Record<SessionAction, { label: string; done: string }> = {
  start: { label: 'Start session', done: 'started' },
  complete: { label: 'Complete session', done: 'completed' },
  resume: { label: 'Resume session', done: 'resumed' },
};

/** The step that follows the status: start a planned session, complete a running one, resume a finished one. */
export function nextSessionAction(status: SessionStatus): SessionAction {
  return status === 'planned' ? 'start' : status === 'in_progress' ? 'complete' : 'resume';
}

/** Runs a step on a session and tells the person how it went. */
export function useSessionRunner(projectId: number) {
  const act = useSessionAction(projectId);
  return {
    pending: act.isPending,
    run: async (session: { id: number; key: string }, action: SessionAction) => {
      try {
        await act.mutateAsync({ sessionId: session.id, action });
        notifySuccess(`${session.key} ${SESSION_ACTION_TEXT[action].done}.`);
      } catch (err) {
        notifyError(err, translateNow('Could not {action} the session', { action }));
      }
    },
  };
}
