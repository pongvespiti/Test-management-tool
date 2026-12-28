import { describe, expect, it } from '@jest/globals';
import { isRunOpen, isRunOverdue } from '../src/logic/overdue';

const run = {
  planStatus: 'in_progress' as const,
  counts: { untested: 1 },
  dueDate: '2026-11-10',
};

describe('isRunOverdue', () => {
  it('is true after the due date while cases are untested', () => {
    expect(isRunOverdue(run, '2026-11-11')).toBe(true);
    expect(isRunOverdue({ ...run, planStatus: 'draft' }, '2026-11-11')).toBe(true);
  });

  it('is false on the due date itself, before it and without one', () => {
    expect(isRunOverdue(run, '2026-11-10')).toBe(false);
    expect(isRunOverdue(run, '2026-11-09')).toBe(false);
    expect(isRunOverdue({ ...run, dueDate: null }, '2026-11-11')).toBe(false);
  });

  it('is false once nothing is untested, also for a run without cases', () => {
    expect(isRunOverdue({ ...run, counts: { untested: 0 } }, '2026-11-11')).toBe(false);
  });

  it('is false in a completed plan and true again when the plan is reopened', () => {
    expect(isRunOverdue({ ...run, planStatus: 'completed' }, '2026-11-11')).toBe(false);
    expect(isRunOverdue({ ...run, planStatus: 'in_progress' }, '2026-11-11')).toBe(true);
  });
});

describe('isRunOpen', () => {
  it('needs untested cases and a plan that is not completed', () => {
    expect(isRunOpen(run)).toBe(true);
    expect(isRunOpen({ ...run, planStatus: 'completed' })).toBe(false);
    expect(isRunOpen({ ...run, counts: { untested: 0 } })).toBe(false);
  });
});
