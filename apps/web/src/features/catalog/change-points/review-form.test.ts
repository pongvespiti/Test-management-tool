import { describe, expect, it } from '@jest/globals';
import { translate } from '@/lib/i18n';
import { makeFunction, makePoint, makeSetClass, makeSetDetail } from '../test-fixtures';
import {
  changePointsBody,
  finaliseBody,
  functionIssue,
  isTouched,
  newPoint,
  openForm,
  rebaseReview,
  type PointDraft,
  type ReviewForm,
} from './review-form';
import { finalSinceText, missingText, setDifferences, testAgainNames } from './review-texts';

const t = (text: string, values?: Parameters<typeof translate>[2]) => translate('en', text, values);
const T1 = '2026-12-20T07:05:00.000Z';
const develop = makeSetDetail({ label: 'develop' });
const reviewed = makeSetDetail({
  finalisedAt: T1,
  changePoints: [makePoint(), makePoint({ id: 2, text: 'Fan', decision: 'no_new_test' })],
});
const eco = makeFunction(1, 'Eco');
const fan = makePoint({ id: 2, text: 'Fan', decision: 'no_new_test' });
const typed = (overrides: Partial<PointDraft> = {}): PointDraft => ({
  ...newPoint('new-0'),
  text: 'Mine',
  decision: 'no_new_test',
  reason: 'Because',
  ...overrides,
});
const edit = (change: (points: PointDraft[]) => PointDraft[], from = reviewed): ReviewForm => {
  const form = openForm(from, 'edit');
  return { ...form, points: change(form.points), reason: 'Edit' };
};
const of = (points: readonly PointDraft[]) => points.map((p) => [p.id, p.text]);

describe('the form', () => {
  it('opens empty for Change to Final and with the saved points for an edit', () => {
    expect(openForm(develop, 'finalise')).toEqual({
      points: [],
      nothingChanged: false,
      reason: '',
    });
    expect(of(openForm(reviewed, 'edit').points)).toEqual([
      [1, reviewed.changePoints[0]!.text],
      [2, 'Fan'],
    ]);
    const nothing = { ...reviewed, changePoints: [] };
    expect(openForm(nothing, 'edit').nothingChanged).toBe(true);
    expect(isTouched(openForm(nothing, 'edit'), nothing, 'edit')).toBe(false);
  });

  it('counts a new empty card, a changed path and a typed reason as touched', () => {
    const form = openForm(develop, 'finalise');
    expect(isTouched({ ...form, points: [newPoint('a')] }, develop, 'finalise')).toBe(true);
    expect(isTouched({ ...openForm(reviewed, 'edit'), reason: 'x' }, reviewed, 'edit')).toBe(true);
    const remote = edit(([p, ...rest]) => [
      { ...p!, functions: [{ ...p!.functions[0]!, controlPaths: ['app', 'remote'] }] },
      ...rest,
    ]);
    expect(isTouched({ ...remote, reason: '' }, reviewed, 'edit')).toBe(true);
  });

  it('sends every class that uses the set, and none for a previous set', () => {
    const form = { points: [typed({ text: ' Mine ' })], nothingChanged: false, reason: '' };
    const shared = {
      ...develop,
      currentClasses: [makeSetClass(), makeSetClass({ size: 50, modelId: 8 })],
    };
    expect(finaliseBody(form, shared)).toEqual({
      points: [{ text: 'Mine', decision: 'no_new_test', reason: 'Because', functions: [] }],
      nothingChanged: false,
      updatedAt: develop.updatedAt,
      classIds: [250, 500],
    });
    expect(finaliseBody(form, { ...develop, currentClasses: [] }).classIds).toEqual([]);
  });

  it('keeps the ids of saved points in an edit', () => {
    const body = changePointsBody(
      edit((points) => [points[1]!, typed()]),
      reviewed,
    );
    expect(body.points.map((p) => p.id)).toEqual([2, null]);
    expect(body.reason).toBe('Edit');
  });
});

describe('functionIssue', () => {
  const fn = { functionId: 1, name: 'Eco', controlPaths: ['app' as const], stored: [] };
  it('knows a function that is gone, and a retired one that was not there before', () => {
    const retired = [{ ...eco, retiredAt: T1 }];
    expect(functionIssue(fn, undefined)).toBeNull();
    expect(functionIssue(fn, [eco])).toBeNull();
    expect(functionIssue(fn, [])).toBe('gone');
    expect(functionIssue(fn, retired)).toBe('retired');
    expect(functionIssue({ ...fn, stored: ['app'] }, retired)).toBeNull();
    expect(
      functionIssue({ ...fn, controlPaths: ['app', 'remote'], stored: ['app'] }, retired),
    ).toBe('retired');
  });
});

describe('rebaseReview', () => {
  const mine: ReviewForm = { points: [typed()], nothingChanged: false, reason: '' };

  it('sends the same list again when only the record moved on', () => {
    const now = { ...develop, updatedAt: T1 };
    expect(rebaseReview(mine, 'finalise', develop, now)).toEqual({
      mode: 'finalise',
      form: mine,
      look: null,
    });
  });

  it('asks for a look when other classes use the set', () => {
    const now = { ...develop, currentClasses: [makeSetClass(), makeSetClass({ size: 35 })] };
    expect(rebaseReview(mine, 'finalise', develop, now)?.look).toBe('classes');
  });

  it('puts my points after theirs when somebody else changed it to Final first', () => {
    const next = rebaseReview(mine, 'finalise', develop, reviewed)!;
    expect(next).toMatchObject({ mode: 'edit', look: 'finalised' });
    expect(of(next.form.points)).toEqual([
      ...of(openForm(reviewed, 'edit').points),
      [null, 'Mine'],
    ]);
    const nothing = { points: [], nothingChanged: true, reason: '' };
    expect(rebaseReview(nothing, 'finalise', develop, reviewed)?.form.nothingChanged).toBe(false);
  });

  it('has no place for them in a Final set without a review', () => {
    expect(rebaseReview(mine, 'finalise', develop, makeSetDetail())).toBeNull();
  });

  it('has no place for them in a set whose IDs were corrected for every class', () => {
    const gone = { ...reviewed, currentClasses: [], pastClasses: [], updatedAt: T1 };
    expect(
      rebaseReview(
        edit((points) => points.slice(1)),
        'edit',
        reviewed,
        gone,
      ),
    ).toBeNull();
    const form = { points: [typed()], nothingChanged: false, reason: '' };
    const draft = { ...gone, label: 'develop' as const, finalisedAt: null };
    expect(rebaseReview(form, 'finalise', develop, draft)).toBeNull();
  });

  it('asks for a look at an edit when other classes use the set', () => {
    const now = { ...reviewed, currentClasses: [], pastClasses: reviewed.currentClasses };
    const form = edit((points) => points.slice(1));
    expect(rebaseReview(form, 'edit', reviewed, now)).toMatchObject({ look: 'classes' });
  });

  it('makes every point new when the set is Develop again', () => {
    const next = rebaseReview(
      edit((points) => points),
      'edit',
      reviewed,
      develop,
    )!;
    expect(next).toMatchObject({ mode: 'finalise', look: 'reopened' });
    expect(next.form.points.map((p) => p.id)).toEqual([null, null]);
    expect(next.form.points[0]!.functions[0]!.stored).toEqual([]);
  });

  it('merges an edit: my fields on theirs, their new points, my removals', () => {
    const now = {
      ...reviewed,
      changePoints: [
        makePoint({ reason: 'Their reason' }),
        fan,
        makePoint({ id: 3, text: 'Theirs' }),
      ],
    };
    const form = edit(([first]) => [{ ...first!, text: 'My text' }, typed()]);
    const next = rebaseReview(form, 'edit', reviewed, now)!;
    expect(next.look).toBeNull();
    expect(of(next.form.points)).toEqual([
      [1, 'My text'],
      [3, 'Theirs'],
      [null, 'Mine'],
    ]);
    expect(next.form.points[0]!.reason).toBe('Their reason');
  });

  it('never sends the id of a point that is gone', () => {
    const now = { ...reviewed, changePoints: [] };
    const form = edit(([first, second]) => [{ ...first!, text: 'My text' }, second!]);
    // The one I had not touched stays withdrawn.
    expect(of(rebaseReview(form, 'edit', reviewed, now)!.form.points)).toEqual([[null, 'My text']]);
  });

  it('does not keep "nothing changed" beside a point of somebody else', () => {
    const now = { ...reviewed, changePoints: [...reviewed.changePoints, makePoint({ id: 3 })] };
    const form = { ...edit(() => []), nothingChanged: true };
    const next = rebaseReview(form, 'edit', reviewed, now)!;
    expect(next).toMatchObject({ look: 'points', form: { nothingChanged: false } });
  });
});

describe('texts', () => {
  const missing = (
    form: Partial<ReviewForm>,
    mode: 'finalise' | 'edit' = 'finalise',
    list = [eco],
  ) =>
    missingText({
      form: { points: [], nothingChanged: false, reason: '', ...form },
      mode,
      seen: mode === 'edit' ? reviewed : develop,
      functions: list,
      maxPoints: 50,
      t,
    });

  it('says the first thing that is missing', () => {
    expect(missing({})).toBe('Add a change point or tick that nothing changed');
    expect(missing({ nothingChanged: true })).toBeNull();
    expect(missing({ points: [typed(), newPoint('b')] })).toBe(
      'Change point 2 still needs: What changed, Reason, Test it again?',
    );
    expect(missing({ points: [typed({ decision: 'test_again' })] })).toBe(
      'Change point 1 still needs: Functions it touches',
    );
    const functions = [{ functionId: 1, name: 'Eco', controlPaths: [], stored: [] }];
    expect(missing({ points: [typed({ functions })] })).toBe(
      'Change point 1 still needs: App, Remote or both',
    );
    expect(missing({ points: [typed({ functions })] }, 'finalise', [])).toBe(
      'Change point 1: take out Eco, it is no longer in the list',
    );
    expect(missing({ points: [typed({ text: '\0' })] })).toMatch(/cannot be saved/);
  });

  it('wants a difference and a reason for an edit', () => {
    const { points } = openForm(reviewed, 'edit');
    expect(missing({ points }, 'edit')).toBe('Nothing is different from what is saved');
    expect(missing({ points: points.slice(1) }, 'edit')).toBe('Write the reason for the edit');
    expect(missing({ points: points.slice(1), reason: 'x' }, 'edit')).toBeNull();
  });

  it('words the line of an opened row', () => {
    expect(finalSinceText(T1, { test_again: 1, no_new_test: 1 }, t)).toBe(
      'Final since Dec 20, 2026, same IDs. 2 change points: 1 to test again, 1 without a new test.',
    );
    expect(finalSinceText(T1, { test_again: 0, no_new_test: 0 }, t)).toMatch(
      /same IDs\. Nothing changed in the unit\.$/,
    );
  });

  it('names the functions in the order of the catalog', () => {
    expect(testAgainNames([2, 1], [], [eco, makeFunction(2, 'Timer')])).toEqual(['Eco', 'Timer']);
  });

  it('lists what somebody else changed in the set', () => {
    const rows = setDifferences(develop, { ...reviewed, currentClasses: [] }, t);
    expect(rows.map((r) => r.label)).toEqual(['Label', 'Used by', 'New point', 'New point']);
    expect(rows[0]!.value).toBe('Final');
    expect(rows[2]!.value).toContain('Eco via app · Test again');
    expect(setDifferences(reviewed, { ...reviewed, changePoints: [fan] }, t)).toEqual([
      { label: 'Withdrawn point', value: reviewed.changePoints[0]!.text },
    ]);
  });
});
