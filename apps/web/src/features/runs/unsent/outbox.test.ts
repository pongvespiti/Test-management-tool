import { afterEach, describe, expect, it } from '@jest/globals';
import type { SavedRunCaseDTO } from '@tmt/shared';
import { ApiError } from '@/services/client';
import type { ResultDraft } from '../drafts';
import { Outbox, type OutboxEvents } from './outbox';
import type { UnsentState } from './unsent-model';

const draft = (actualResult: string): ResultDraft => ({
  status: 'ok',
  actualResult,
  remark: '',
  elapsedSec: 0,
  waitingSec: 0,
  timerStartedAt: null,
  stepResults: [],
});

const noUndo = {
  undo: () => Promise.reject(new Error('not asked for')),
  onUndone: () => undefined,
  onUndoRefused: () => undefined,
};

const outbox = () =>
  new Outbox(1, {
    send: () => new Promise(() => undefined),
    onSaved: () => undefined,
    onSameAnswer: () => undefined,
    onStale: () => undefined,
    ...noUndo,
    sessionUserId: async () => 1,
  });

describe('Outbox', () => {
  afterEach(() => window.localStorage.clear());

  it.each<UnsentState>(['conflict', 'closed'])(
    'keeps the typed work of a %s entry when the case is saved again',
    (state) => {
      window.localStorage.setItem(
        'tmt:unsent:1:102',
        JSON.stringify({
          userId: 1,
          projectId: 3,
          runId: 7,
          runCaseId: 102,
          displayId: 'UOT-002',
          state,
          saves: [{ key: 'key-of-before', body: { status: 'ok' }, seen: null, draft: draft('a') }],
          draft: draft('Typed before'),
          at: 1,
        }),
      );
      const box = outbox();
      box.enqueue({
        projectId: 3,
        runId: 7,
        runCaseId: 102,
        displayId: 'UOT-002',
        body: { status: 'ok' },
        draft: draft('Typed now'),
        seen: 55,
      });
      expect(box.get(102)?.kept?.actualResult).toBe('Typed before');
    },
  );

  const save = (box: Outbox) =>
    box.enqueue({
      projectId: 3,
      runId: 7,
      runCaseId: 102,
      displayId: 'UOT-002',
      body: { status: 'ok' },
      draft: draft('Typed now'),
      seen: null,
    });

  const answering = (send: OutboxEvents['send'], sessionUserId: number) =>
    new Outbox(1, {
      send,
      onSaved: () => undefined,
      onSameAnswer: () => undefined,
      onStale: () => undefined,
      ...noUndo,
      ...noUndo,
      sessionUserId: async () => sessionUserId,
    });

  it('still has the stuck work after the new save is answered', async () => {
    window.localStorage.setItem(
      'tmt:unsent:1:102',
      JSON.stringify({
        userId: 1,
        runCaseId: 102,
        state: 'closed',
        saves: [{ key: 'key-of-before', body: { status: 'ok' }, seen: null, draft: draft('a') }],
        draft: draft('Typed before'),
        at: 1,
      }),
    );
    const box = answering(async () => ({ savedResultId: 9 }) as SavedRunCaseDTO, 1);
    save(box);
    await new Promise((r) => setTimeout(r, 0));
    expect(box.get(102)).toMatchObject({ state: 'held', saves: [] });
    expect(box.get(102)?.kept?.actualResult).toBe('Typed before');
  });

  it.each([
    [1, 'closed'],
    [2, 'auth'],
  ])('a role refusal while user %s is signed in leaves user 1 %s', async (session, state) => {
    const box = answering(async () => {
      throw new ApiError(403, 'FORBIDDEN', 'No right');
    }, session);
    save(box);
    await new Promise((r) => setTimeout(r, 0));
    expect(box.get(102)?.state).toBe(state);
  });
});

describe('Outbox offer after a refused save', () => {
  afterEach(() => window.localStorage.clear());

  it.each([
    [400, 'VALIDATION_ERROR', 'refused'],
    [409, 'PLAN_LOCKED', 'closed'],
  ])('is withdrawn after %s %s: nothing was written', async (status, code, state) => {
    const box = new Outbox(1, {
      send: () => Promise.reject(new ApiError(status, code, 'no')),
      onSaved: () => undefined,
      onSameAnswer: () => undefined,
      onStale: () => undefined,
      ...noUndo,
      sessionUserId: async () => 1,
    });
    box.enqueue({
      projectId: 3,
      runId: 7,
      runCaseId: 102,
      displayId: 'UOT-002',
      body: { status: 'ok' },
      draft: draft('a'),
      seen: null,
    });
    expect(box.getSnapshot().offer).not.toBeNull();
    for (let i = 0; i < 5; i++) await Promise.resolve();
    expect(box.get(102)?.state).toBe(state);
    expect(box.getSnapshot().offer).toBeNull();
  });
});

describe('Outbox undo', () => {
  afterEach(() => window.localStorage.clear());

  const save = (box: Outbox, actual: string) =>
    box.enqueue({
      projectId: 3,
      runId: 7,
      runCaseId: 102,
      displayId: 'UOT-002',
      body: { status: 'ok', actualResult: actual },
      draft: {
        status: 'ok',
        actualResult: actual,
        remark: '',
        elapsedSec: 0,
        waitingSec: 0,
        timerStartedAt: null,
        stepResults: [],
      },
      seen: null,
    });
  const silent = () =>
    new Outbox(1, {
      send: () => new Promise(() => undefined),
      undo: () => Promise.reject(new Error('not asked for')),
      onSaved: () => undefined,
      onSameAnswer: () => undefined,
      onStale: () => undefined,
      onUndone: () => undefined,
      onUndoRefused: () => undefined,
      sessionUserId: async () => 1,
    });

  it('removes a queued save that was never sent', () => {
    const box = silent();
    save(box, 'first');
    save(box, 'second');
    expect(box.undo(box.getSnapshot().offer!)).toBe('removed');
    expect(box.get(102)?.saves.map((s) => s.body.actualResult)).toEqual(['first']);
    expect(box.getSnapshot().offer).toBeNull();
  });

  it('keeps a save on its way, noted to be undone once answered', () => {
    const box = silent();
    save(box, 'only');
    expect(box.undo(box.getSnapshot().offer!)).toBe('pending');
    expect(box.get(102)?.saves[0]).toMatchObject({ tried: true, undo: true });
  });
});
