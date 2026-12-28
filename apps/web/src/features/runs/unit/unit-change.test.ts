import { describe, expect, it } from '@jest/globals';
import { LEAD, makeProposal, TESTER } from '@/features/catalog/test-fixtures';
import { makeUnit } from './test-fixtures';
import { unitChange } from './unit-change';

const LATER = '2026-12-21T08:00:00.000Z';
const waiting = () => makeUnit({ state: 'waiting', proposal: makeProposal() });

describe('who changed the unit while it was being edited', () => {
  it('names who read the unit again', () => {
    const now = makeUnit();
    const reading = { ...now.reading!, by: TESTER, at: LATER };
    expect(unitChange(makeUnit(), { ...now, reading })).toEqual({
      changedBy: TESTER,
      changedAt: LATER,
    });
  });

  it('names who decided the request, not who read the unit', () => {
    const proposal = makeProposal({ status: 'approved' });
    const now = makeUnit({
      state: 'approved',
      proposal: { ...proposal, decision: { at: LATER, by: LEAD, note: null, approved: null } },
    });
    expect(unitChange(waiting(), now)).toEqual({ changedBy: LEAD, changedAt: LATER });
  });

  it('names who corrected the record', () => {
    const now = makeUnit({ state: 'corrected_later', correction: { by: LEAD, at: LATER } });
    expect(unitChange(makeUnit(), now)).toEqual({ changedBy: LEAD, changedAt: LATER });
  });

  it('names nobody when nothing says who it was, as after Back to Develop', () => {
    expect(unitChange(makeUnit(), makeUnit({ label: 'develop' }))).toEqual({});
    expect(unitChange(makeUnit(), makeUnit({ state: 'not_recorded' }))).toEqual({});
  });
});
