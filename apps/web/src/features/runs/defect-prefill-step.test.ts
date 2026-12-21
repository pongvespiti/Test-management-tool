import { describe, expect, it } from '@jest/globals';
import { stepDefectPrefill } from './defect-prefill';
import type { ResultDraft } from './drafts';
import { makeRun, makeRunCase } from './test-fixtures';

const steps = [
  { action: 'Open the app', expected: 'Home opens', sharedStepName: null },
  { action: 'Look at the room card', expected: 'Set point 25.5', sharedStepName: null },
  { action: 'Switch to dark mode', expected: 'Readable', sharedStepName: null },
];
const rc = makeRunCase({
  displayId: 'UI-021',
  title: 'Home shows the room temperature',
  template: 'steps',
  steps,
  precondition: 'Phone A signed in',
  stepResults: [
    { status: 'ok', actual: '' },
    { status: 'ng', actual: 'Shows 25 without the decimal' },
    { status: 'blocked', actual: 'Dark mode missing' },
  ],
});

describe('stepDefectPrefill', () => {
  const p = stepDefectPrefill(rc, makeRun(), null, 1);

  it('marks the failing step in the steps to reproduce, after the precondition', () => {
    expect(p.steps).toBe(
      [
        'Precondition:\nPhone A signed in',
        ['1. Open the app', '→ 2. Look at the room card  [FAILED]', '3. Switch to dark mode'].join(
          '\n',
        ),
      ].join('\n\n'),
    );
  });

  it('uses all expected results and the title like the case-level defect', () => {
    expect(p.title).toBe('[UI-021] Home shows the room temperature');
    expect(p.expected).toBe('1. Home opens\n2. Set point 25.5\n3. Readable');
  });

  it('puts the note of this step first, then other failed steps, then the case result', () => {
    const withCase = stepDefectPrefill(rc, makeRun(), null, 2);
    expect(withCase.actual).toBe(
      'Step 3 (Blocked): Dark mode missing\nStep 2 (NG): Shows 25 without the decimal',
    );
    expect(p.actual!.split('\n')[0]).toBe('Step 2 (NG): Shows 25 without the decimal');
  });

  it('reads the unsaved draft instead of the saved result', () => {
    const draft = {
      actualResult: 'Whole case differs',
      stepResults: [
        { status: 'ng', actual: 'Draft note' },
        { status: 'ok', actual: '' },
        { status: 'untested', actual: '' },
      ],
    } as unknown as ResultDraft;
    expect(stepDefectPrefill(rc, makeRun(), draft, 0).actual).toBe(
      'Step 1 (NG): Draft note\nWhole case differs',
    );
  });
});
