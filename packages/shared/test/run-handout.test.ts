import { describe, expect, it } from '@jest/globals';
import { runCanChangeHands, runNeedsTester } from '../src';

const tester = { id: 5, username: 'tom', displayName: 'Tom' };

describe('handing runs out', () => {
  it('lets an open run change hands until it is done', () => {
    expect(runCanChangeHands({ planStatus: 'draft', state: 'not_started' })).toBe(true);
    expect(runCanChangeHands({ planStatus: 'in_progress', state: 'in_progress' })).toBe(true);
    expect(runCanChangeHands({ planStatus: 'in_progress', state: 'done' })).toBe(false);
  });

  it('never lets a run of a completed plan change hands (the API answers 409 PLAN_LOCKED)', () => {
    for (const state of ['not_started', 'in_progress', 'done'] as const) {
      expect(runCanChangeHands({ planStatus: 'completed', state })).toBe(false);
    }
  });

  it('counts a run as without a tester only while it can still be handed out', () => {
    const free = { tester: null, planStatus: 'in_progress', state: 'in_progress' } as const;
    expect(runNeedsTester(free)).toBe(true);
    expect(runNeedsTester({ ...free, tester })).toBe(false);
    expect(runNeedsTester({ ...free, state: 'done' })).toBe(false);
    expect(runNeedsTester({ ...free, planStatus: 'completed' })).toBe(false);
  });
});
