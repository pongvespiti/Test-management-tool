'use client';

import { useQueryClient } from '@tanstack/react-query';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { useAuth } from '@/providers/auth-provider';
import { useOptions } from '@/services/options';
import { Outbox, type OutboxSnapshot } from './outbox';
import { eventsFor } from './outbox-events';
import type { UnsentResult } from './unsent-model';

const OutboxContext = createContext<Outbox | null>(null);

/** Saves that still need the server (or a choice); kept drafts and closed ones do not count. */
export const isUnsent = (e: UnsentResult) =>
  e.state === 'waiting' || e.state === 'auth' || e.state === 'conflict';

/** Sends the signed-in person's results, on every page, until the server has answered them. */
export function OutboxProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const userId = useAuth().user?.id ?? null;
  const outbox = useMemo(
    () => (userId === null ? null : new Outbox(userId, eventsFor(qc))),
    [userId, qc],
  );

  useEffect(() => {
    if (!outbox) return;
    outbox.start();
    const online = () => outbox.flush();
    // Leaving with something not yet saved: the browser asks. The queue is kept either way.
    const leave = (e: BeforeUnloadEvent) => {
      if (outbox.getSnapshot().entries.some(isUnsent)) e.preventDefault();
    };
    window.addEventListener('online', online);
    window.addEventListener('storage', outbox.refresh);
    window.addEventListener('beforeunload', leave);
    return () => {
      outbox.stop();
      window.removeEventListener('online', online);
      window.removeEventListener('storage', outbox.refresh);
      window.removeEventListener('beforeunload', leave);
    };
  }, [outbox]);

  return (
    <OutboxContext.Provider value={outbox}>
      {outbox && <Retry outbox={outbox} />}
      {children}
    </OutboxContext.Provider>
  );
}

/** Tries again by itself while something waits (how often comes from the server). */
function Retry({ outbox }: { outbox: Outbox }) {
  const { entries } = useSyncExternalStore(
    outbox.subscribe,
    outbox.getSnapshot,
    outbox.getSnapshot,
  );
  return entries.some((e) => e.state === 'waiting') ? <RetryTimer outbox={outbox} /> : null;
}

function RetryTimer({ outbox }: { outbox: Outbox }) {
  const seconds = useOptions().data?.resultRetrySeconds;
  useEffect(() => {
    if (!seconds) return;
    const timer = window.setInterval(() => outbox.flush(), seconds * 1000);
    return () => window.clearInterval(timer);
  }, [outbox, seconds]);
  return null;
}

export function useOutbox(): Outbox {
  const outbox = useContext(OutboxContext);
  if (!outbox) throw new Error('useOutbox() used without a signed-in OutboxProvider');
  return outbox;
}

export function useOutboxSnapshot(): OutboxSnapshot {
  const outbox = useOutbox();
  return useSyncExternalStore(outbox.subscribe, outbox.getSnapshot, outbox.getSnapshot);
}

/** The unsent entry of one run case and whether it is on its way right now. */
export function useUnsent(runCaseId: number): { entry: UnsentResult | null; sending: boolean } {
  const { entries, sending } = useOutboxSnapshot();
  return {
    entry: entries.find((e) => e.runCaseId === runCaseId) ?? null,
    sending: sending.has(runCaseId),
  };
}
