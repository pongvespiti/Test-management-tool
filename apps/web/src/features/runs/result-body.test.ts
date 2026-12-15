import { describe, expect, it } from '@jest/globals';
import type { ResultDraft } from './drafts';
import { buildResultBody } from './result-form';

const base: ResultDraft = {
  status: 'untested',
  actualResult: '',
  remark: '',
  elapsedSec: 0,
  waitingSec: 0,
  timerStartedAt: null,
  stepResults: [],
};

describe('buildResultBody time fields', () => {
  it('sends neither time while it equals the saved value', () => {
    expect(buildResultBody({ ...base, status: 'ok' }, base, 0)).toEqual({
      status: 'ok',
      actualResult: '',
      remark: '',
    });
  });

  it('sends hands-on and waiting time apart when they changed', () => {
    const body = buildResultBody(
      { ...base, status: 'ok', elapsedSec: 90, waitingSec: 300 },
      base,
      0,
    );
    expect(body).toMatchObject({ elapsedSec: 90, waitingSec: 300 });
  });

  it('clears a saved time with null when it was reset', () => {
    const saved = { ...base, status: 'ok' as const, elapsedSec: 60, waitingSec: 30 };
    const body = buildResultBody({ ...saved, elapsedSec: 0, waitingSec: 0 }, saved, 0);
    expect(body).toMatchObject({ elapsedSec: null, waitingSec: null });
  });
});
