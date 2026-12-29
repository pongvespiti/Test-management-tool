import { describe, expect, it } from '@jest/globals';
import { decide, handoverMessages, type Handover, type LockedRun } from './team-assign.rules.js';

const locked: LockedRun = { testerId: 1, dueDate: null, planCompleted: false, done: false };
const to = (testerId: number | null, dueDate?: string | null) => ({
  testerId,
  dueDate,
  testerGone: false,
  expected: { testerId: 1, dueDate: null },
});

describe('what happens to one item', () => {
  it('takes the first rule that applies', () => {
    const outcome = (run: LockedRun | undefined, wanted = to(2)) =>
      decide(run, wanted, true).outcome;
    expect(outcome(undefined)).toBe('not_found');
    expect(decide({ ...locked, planCompleted: true }, to(1), true)).toEqual({
      outcome: 'given',
      write: false,
      unchanged: true,
    });
    expect(outcome({ ...locked, planCompleted: true, done: true })).toBe('plan_locked');
    expect(outcome({ ...locked, done: true, testerId: 3 })).toBe('done');
    expect(outcome({ ...locked, testerId: 3 })).toBe('changed_by_other');
    expect(outcome({ ...locked, dueDate: '2026-01-01' })).toBe('changed_by_other');
    expect(decide(locked, to(2), true)).toEqual({
      outcome: 'given',
      write: true,
      unchanged: false,
    });
  });

  it('gives a finished run on the single-run route, which compares nothing', () => {
    const wanted = { testerId: 2, dueDate: undefined, testerGone: false };
    expect(decide({ ...locked, done: true, testerId: 9 }, wanted, false).write).toBe(true);
  });

  it('says that the previous tester is gone, also when nothing is left to write', () => {
    const wanted = { ...to(null), testerGone: true };
    expect(decide(locked, wanted, true).outcome).toBe('tester_gone');
    expect(decide({ ...locked, testerId: null }, wanted, true)).toEqual({
      outcome: 'tester_gone',
      write: false,
      unchanged: true,
    });
  });
});

describe('messages', () => {
  const h = (runId: number, from: number | null, toId: number | null, releaseId = 4): Handover => ({
    runId,
    code: `R${runId}`,
    docNo: 'DOC',
    releaseId,
    from,
    to: toId,
  });
  const of = (handovers: Handover[]) =>
    handoverMessages(7, handovers).map((m) => [m.userId, m.message.title.key, m.link]);

  it('links one run to the run and several to My work of their release', () => {
    expect(of([h(1, null, 2)])).toEqual([[2, 'run_assigned_plain', '/projects/7/runs/1']]);
    expect(of([h(1, null, 2), h(2, null, 2)])).toEqual([
      [2, 'runs_given_many', '/projects/7/my-work?release=4'],
    ]);
    expect(of([h(1, null, 2), h(2, null, 2, 5)])[0]![2]).toBe('/projects/7/my-work');
  });

  it('tells whoever lost runs where they went, and says nothing for a date only', () => {
    expect(of([h(1, 3, null)])[0]![1]).toBe('run_taken_back_plain');
    expect(of([h(1, 3, null), h(2, 3, null)])[0]![1]).toBe('runs_taken_back_many');
    expect(of([h(1, 3, 2), h(2, 3, 2)]).find((m) => m[0] === 3)![1]).toBe('runs_moved_many');
    expect(of([h(1, 3, 2), h(2, 3, null)]).find((m) => m[0] === 3)![1]).toBe('runs_removed_many');
    expect(of([h(1, 3, 3)])).toEqual([]);
  });
});
