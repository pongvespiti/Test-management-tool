import { describe, expect, it } from '@jest/globals';
import type { CaseStepDTO } from '@tmt/shared';
import { diffCase, diffSteps, shortDetail } from './review-case-model';

const step = (action: string, expected = ''): CaseStepDTO => ({ kind: 'step', action, expected });
const stored = (action: string, expected = '') => ({ kind: 'step', action, expected });

describe('diffSteps', () => {
  it('marks edited, new and unchanged lines', () => {
    const now = [
      step('Power on the unit', 'Cool mode'),
      step('Press MODE twice', 'Heat'),
      step('Press MODE again', 'Dry'),
      step('Set swing to Auto', 'Louver moves'),
    ];
    const was = [
      stored('Power on the unit', 'Cool mode'),
      stored('Press MODE once', 'Heat'),
      stored('Press MODE again', 'Dry'),
    ];
    const rows = diffSteps(now, was);
    expect(rows.map((r) => r.change)).toEqual(['same', 'edited', 'same', 'new']);
    expect(rows[1]!.action.filter((p) => p.kind !== 'same').map((p) => p.text)).toEqual([
      'once',
      'twice',
    ]);
    expect(rows[3]!.now?.from).toBe(4);
  });

  it('shows a dropped line as removed and keeps the order', () => {
    const rows = diffSteps([step('A'), step('C')], [stored('A'), stored('B'), stored('C')]);
    expect(rows.map((r) => r.change)).toEqual(['same', 'removed', 'same']);
    expect(rows[1]!.was?.from).toBe(2);
    expect(rows[1]!.action).toEqual([{ text: 'B', kind: 'removed' }]);
  });

  it('treats everything as new when the old version had no steps', () => {
    expect(diffSteps([step('A')], undefined).map((r) => r.change)).toEqual(['new']);
  });

  it('numbers a shared block by the steps it adds', () => {
    const shared: CaseStepDTO = {
      kind: 'shared',
      sharedStepId: 7,
      name: 'Login',
      steps: [
        { action: 'Open', expected: '' },
        { action: 'Sign in', expected: '' },
      ],
    };
    const rows = diffSteps([shared, step('After')], [{ kind: 'shared', sharedStepId: 7 }]);
    expect(rows.map((r) => r.change)).toEqual(['same', 'new']);
    expect(rows[1]!.now?.from).toBe(3);
  });
});

describe('diffCase', () => {
  it('lists the changes and counts them, steps apart from other fields', () => {
    const current = {
      template: 'steps' as const,
      steps: [step('Press MODE twice', 'Heat'), step('New step')],
    };
    const diff = diffCase(
      current,
      {
        title: 'Case',
        priority: 'high',
        steps: [stored('Press MODE twice', 'Heat'), stored('New step')],
      },
      { title: 'Case', priority: 'normal', steps: [stored('Press MODE once', 'Heat')] },
      [],
    );
    expect(diff.counts).toEqual({ edited: 1, added: 1, removed: 0, fields: 1 });
    expect(diff.changes.map((c) => c.label)).toEqual([
      'Step {no} edited',
      'Step {no} added',
      'Priority',
    ]);
    expect(diff.changes[0]!.detail).toBe('“once” → “twice”');
  });

  it('has no step rows for a text case', () => {
    const diff = diffCase(
      { template: 'text', steps: [] },
      { procedure: 'Press MODE twice' },
      { procedure: 'Press MODE once' },
      [],
    );
    expect(diff.rows).toEqual([]);
    expect(diff.fields.map((f) => f.label)).toEqual(['Procedure']);
  });
});

describe('shortDetail', () => {
  it('shows only the words that differ', () => {
    expect(
      shortDetail([
        { text: 'x ', kind: 'same' },
        { text: 'a', kind: 'removed' },
        { text: 'b', kind: 'added' },
      ]),
    ).toBe('“a” → “b”');
    expect(shortDetail([{ text: 'only', kind: 'same' }])).toBe('');
  });
});

describe('diffCase and the review workflow', () => {
  it('does not count a status move as a change', () => {
    const diff = diffCase(
      { template: 'steps', steps: [] },
      { status: 'in_review' },
      { status: 'draft' },
      [],
    );
    expect(diff.changes).toEqual([]);
  });
});
