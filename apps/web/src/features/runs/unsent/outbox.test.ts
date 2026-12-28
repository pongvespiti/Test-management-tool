import { afterEach, describe, expect, it } from '@jest/globals';
import type { ResultDraft } from '../drafts';
import { Outbox } from './outbox';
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

const outbox = () =>
  new Outbox(1, {
    send: () => new Promise(() => undefined),
    onSaved: () => undefined,
    onSameAnswer: () => undefined,
    onStale: () => undefined,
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
});
