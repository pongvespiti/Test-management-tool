import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import {
  freezeToday,
  makeNewSetProposal,
  makeProposal,
  makeProposalDetail,
  makeSet,
  makeSetClass,
} from '../test-fixtures';
import { makeRunRef } from '@/features/runs/unit/test-fixtures';
import type { TFunction } from '@/lib/i18n';
import { typedIds } from '../set-form-model';
import { chosenAnswerText, effectLines } from './approval-effect';
import {
  approvalBody,
  approvalErrors,
  decisionEffect,
  decisionValues,
  isDecisionTyped,
  kindOf,
  rejectionErrors,
  startsTooEarly,
  valuesFor,
} from './decision-model';

const correction = makeProposalDetail(makeProposal());
const first = makeProposalDetail(makeNewSetProposal());
const recorded = makeSet({ id: 70, swIndoor: 'SW-4100' });
/** A new set for a class that has one since `validFrom`. */
const nextAfter = (validFrom: string | null) =>
  makeProposalDetail(makeNewSetProposal({ recorded }), {
    currentPeriodId: 700,
    periods: [{ id: 700, validFrom, validTo: null, set: recorded }],
    wrongSet: recorded,
  });
const say: TFunction = (text, vars = {}) =>
  text.replace(/\|[a-z]+$/, '').replace(/\{(\w+)\}/g, (_, name: string) => String(vars[name]));
const textsOf = (
  seen: typeof correction,
  kind = kindOf(seen),
  values = decisionValues(seen, kind),
) => {
  const effect = decisionEffect(seen, kind, values, seen.existingSet);
  const tooEarly = startsTooEarly(seen, effect);
  return effectLines(effect, { seen, ids: typedIds(values), tooEarly, isRetired: false }, say).map(
    (l) => l.text,
  );
};

beforeEach(() => void freezeToday());
afterEach(() => void jest.useRealTimers());

describe('the decision on a request', () => {
  it('starts from what was sent, and nothing is typed yet', () => {
    const values = decisionValues(correction, 'id_correction');
    expect(values).toMatchObject({ eepromIndoor: 'EE-2216', swIndoor: 'SW-4120', reason: '' });
    expect(isDecisionTyped(correction, 'id_correction', values)).toBe(false);
    expect(isDecisionTyped(correction, 'new_configuration', values)).toBe(true);
    expect(isDecisionTyped(correction, 'id_correction', { ...values, reason: 'x' })).toBe(true);
  });

  it('names in the answers only IDs that differ from the record as it is now', () => {
    // SW indoor was not read, and somebody corrected it in the record after the request was sent.
    const now = makeSet({ id: 51, swIndoor: 'SW-4999', eepromIndoor: 'EE-2261' });
    const partly = { ...correction, notRead: ['swIndoor' as const], wrongSet: now };
    const text = chosenAnswerText(partly, 'id_correction', '2026-12-10', say);
    expect(text).toContain('EE-2216 then starts');
    expect(text).toContain('EE-2261 stays');
    expect(text).not.toContain('SW-');
  });

  it('is about a new set when the class has nothing to correct any more', () => {
    expect(kindOf({ ...correction, wrongSet: null })).toBe('new_configuration');
  });

  it('keeps what was typed and takes the rest from the newest record', () => {
    const typed = {
      ...decisionValues(correction, 'id_correction'),
      swOutdoor: 'SW-9999',
      reason: 'Checked',
      otherClassIds: [7],
    };
    const from = { seen: correction, kind: 'id_correction' as const };
    const now = {
      ...correction,
      ids: { ...correction.ids, swIndoor: 'SW-4500' },
      wrongSet: makeSet({ id: 99 }),
    };
    expect(valuesFor(typed, from, { seen: now, kind: 'id_correction' })).toMatchObject({
      swIndoor: 'SW-4500',
      swOutdoor: 'SW-9999',
      reason: 'Checked',
      // They shared the set that is not the wrong one any more.
      otherClassIds: [],
    });
  });

  it('sends the start only for a new set', () => {
    const asNew = decisionValues(correction, 'new_configuration');
    expect(approvalBody(correction, 'new_configuration', asNew)).toMatchObject({
      validFrom: '2026-12-10',
      wrongConfigurationId: null,
    });
    const body = approvalBody(correction, 'id_correction', asNew);
    expect(body.validFrom).toBeUndefined();
    expect(body.wrongConfigurationId).toBe(50);
  });

  it('takes a start that is not known only for the first set', () => {
    const unknown = { startUnknown: true };
    const kind = 'new_configuration';
    expect(approvalErrors(first, kind, { ...decisionValues(first, kind), ...unknown })).toEqual({});
    const second = nextAfter('2026-12-01');
    expect(
      approvalErrors(second, kind, { ...decisionValues(second, kind), ...unknown }).start,
    ).toBe('Choose the start date');
  });

  it('needs a reason to reject, and to correct without a note', () => {
    const values = decisionValues(correction, 'id_correction');
    expect(rejectionErrors(correction, values)).toEqual({ reason: 'Type a reason' });
    expect(approvalErrors(correction, 'id_correction', values)).toEqual({});
    const noNote = { ...correction, note: null };
    expect(approvalErrors(noNote, 'id_correction', values)).toEqual({ reason: 'Type a reason' });
  });
});

describe('what an approval does', () => {
  it('tells of a first set, a next set and a set of the same day', () => {
    expect(textsOf(first)).toEqual([
      'ACU60X uses the new set from Dec 19, 2026.',
      'It is the first set of ACU60X.',
      'Its label is Develop.',
    ]);
    expect(textsOf(nextAfter('2026-12-01'))).toContain(
      'The set recorded now ends on that day and becomes the previous set.',
    );
    expect(textsOf(nextAfter('2026-12-19')).join(' ')).toMatch(
      /SW-4100 was recorded for the same day and is replaced\./,
    );
  });

  it('warns when the unit was read before the recorded set started', () => {
    const texts = textsOf(nextAfter('2026-12-21'));
    expect(texts[0]).toMatch(/was read before the recorded set started \(Dec 21, 2026\)/);
    expect(texts[1]).toMatch(/so it cannot be approved like this/);
    expect(texts).toHaveLength(2);
    const later = {
      ...decisionValues(nextAfter('2026-12-20'), 'new_configuration'),
      start: '2026-12-21',
    };
    expect(textsOf(nextAfter('2026-12-20'), 'new_configuration', later)).toContain(
      'ACU60X uses the new set from Dec 21, 2026.',
    );
  });

  it('says when nothing would change', () => {
    const has = makeSet({ id: 70, ...first.ids });
    const seen = {
      ...first,
      periods: [{ id: 700, validFrom: '2026-12-01', validTo: null, set: has }],
      existingSet: has,
    };
    expect(textsOf(seen)[0]).toBe('The class has this set already. Nothing changes.');
  });
});

describe('what an approval does with runs', () => {
  const linked = { ...first, runs: [makeRunRef(5, { setId: null }), makeRunRef(7)] };
  const of = (seen: typeof correction) => textsOf(seen).join(' ');

  it('links the runs of the request, newest first, and says they keep their IDs', () => {
    expect(of(linked)).toContain(
      'RUN-7 and RUN-5 are linked to this set and keep the IDs as read.',
    );
    expect(of(first)).not.toContain('linked');
  });

  it('only links them when the class has the set already', () => {
    const known = makeSet({ id: 90, ...typedIds(decisionValues(first, 'new_configuration')) });
    const seen = { ...linked, linkedSets: [known] };
    expect(of(seen)).toContain('The class has this set already. Only the runs are linked.');
    expect(of({ ...seen, runs: [] })).toContain('Nothing changes.');
  });

  it('moves the runs of a corrected class only', () => {
    const seen = {
      ...correction,
      otherClasses: [makeSetClass({ size: 25 })],
      wrongSetRuns: [
        makeRunRef(16, { classId: correction.class.id }),
        makeRunRef(9, { classId: 250 }),
      ],
    };
    expect(of(seen)).toContain(
      'RUN-16 keeps EE-2261 as recorded in the run and shows this correction beside it.',
    );
    expect(of(seen)).toContain('RUN-9 stays linked to the recorded set.');
    const both = { ...decisionValues(seen, 'id_correction'), otherClassIds: [250] };
    expect(textsOf(seen, 'id_correction', both).join(' ')).toContain('RUN-16 and RUN-9 keep');
  });

  it('names the runs of a set that is replaced on the same day', () => {
    const seen = nextAfter(first.validFrom);
    const run = makeRunRef(5, { classId: seen.class.id });
    const texts = of({ ...seen, wrongSetRuns: [run, makeRunRef(6, { classId: 1 })] });
    expect(texts).toContain('SW-4100 was recorded for the same day and is replaced.');
    expect(texts).toContain('RUN-5 stays linked to it.');
    expect(texts).not.toContain('RUN-6');
  });

  it('names three runs and counts the others', () => {
    const runs = [1, 2, 3, 4, 5].map((id) => makeRunRef(id));
    expect(of({ ...first, runs })).toContain('RUN-5, RUN-4, RUN-3 and 2 more are linked');
  });
});
