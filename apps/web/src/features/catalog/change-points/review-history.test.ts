import { describe, expect, it } from '@jest/globals';
import { groupCatalogHistory, type CatalogHistoryEntryDTO } from '@tmt/shared';
import { translate } from '@/lib/i18n';
import {
  historyAction,
  historySentence,
  historySubject,
  operationAction,
} from '../catalog-history-model';
import { makeEntry } from '../test-fixtures';
import { reviewOf, reviewReason, reviewSide, reviewSubject } from './review-history';

const t = (text: string, values?: Parameters<typeof translate>[2]) => translate('en', text, values);
const eco = {
  text: 'Eco',
  decision: 'test_again',
  reason: 'New command',
  functions: [{ functionId: 1, name: 'Eco', controlPaths: ['app'] }],
} as const;
const fan = { text: 'Fan', decision: 'no_new_test', reason: 'Tuned', functions: [] } as const;
const entry = (overrides: object = {}): CatalogHistoryEntryDTO =>
  makeEntry({
    entityType: 'configuration',
    entityId: 41,
    classId: 250,
    size: 25,
    action: 'finalised',
    before: { label: 'develop' },
    after: { label: 'final', points: [eco, fan] },
    ...overrides,
  } as unknown as Partial<CatalogHistoryEntryDTO>);

describe('history of the change points', () => {
  it('reads the rows of all classes as one change', () => {
    const rows = [entry({ id: 1, size: 50, classId: 500 }), entry({ id: 2 })];
    const [group] = groupCatalogHistory(rows);
    expect(reviewOf(group!)).not.toBeNull();
    expect(reviewSubject(group!.entries, t)).toBe('Classes 25, 50');
    const mixed = groupCatalogHistory([entry(), makeEntry({ id: 3 })]);
    expect(reviewOf(mixed[0]!)).toBeNull();
  });

  it('names the class, or the set when no class ever used it', () => {
    expect(historySubject(entry(), t)).toBe('Class 25');
    expect(historySubject(entry({ size: null }), t)).toBe('SW/EEPROM set');
    expect(historySentence(entry(), t)).toBe('Class 25 changed');
  });

  it('words the three actions', () => {
    expect(historyAction(entry(), t)).toBe('Changed to Final, same IDs');
    expect(historyAction(entry({ action: 'points_changed' }), t)).toBe('Change points edited');
    const reopened = { action: 'reopened', after: { label: 'develop' } };
    expect(historyAction(entry({ ...reopened, before: { label: 'final' } }), t)).toBe(
      'Changed back to Develop',
    );
    expect(
      historyAction(entry({ ...reopened, before: { label: 'final', points: [eco] } }), t),
    ).toBe('Changed back to Develop, change points withdrawn');
  });

  it('gives the decisions in numbers as the reason of Change to Final', () => {
    expect(reviewReason(entry(), t)).toBe(
      '2 change points: 1 to test again, 1 without a new test.',
    );
    expect(reviewReason(entry({ after: { label: 'final', points: [] } }), t)).toBe(
      'Nothing changed in the unit.',
    );
    expect(reviewReason(entry({ action: 'points_changed', reason: 'Wrong' }), t)).toBe('Wrong');
  });

  it('shows only the points an edit changed, and none for a set without a review', () => {
    const edited = entry({
      action: 'points_changed',
      before: { label: 'final', points: [eco, fan] },
      after: { label: 'final', points: [{ ...eco, reason: 'Other' }, fan] },
    });
    expect(reviewSide(edited, 'before')).toEqual({ label: null, points: [eco], same: 1 });
    expect(reviewSide(edited, 'after').points).toEqual([{ ...eco, reason: 'Other' }]);
    expect(reviewSide(entry(), 'before')).toEqual({ label: 'develop', points: null, same: 0 });
  });

  it('words what a set lost when it was recorded again after a correction', () => {
    const again = (points?: unknown[], label = 'final') =>
      entry({
        action: 'recorded',
        before: { label, ...(points && { points }) },
        after: { label: 'develop' },
      });
    expect(historyAction(again([eco]), t)).toBe(
      'Set recorded again as new, old change points withdrawn',
    );
    expect(historyAction(again([]), t)).toBe('Set recorded again as new, old review dropped');
    expect(historyAction(again(), t)).toBe('Set recorded again as new, old label dropped');
    expect(reviewSide(again([eco]), 'before')).toEqual({
      label: 'final',
      points: [eco],
      same: 0,
    });
    // The label stands on both sides, also when only the review goes.
    const same = entry({
      action: 'recorded',
      before: { label: 'final', points: [] },
      after: { label: 'final' },
    });
    expect(reviewSide(same, 'before').label).toBe('final');
    expect(reviewSide(same, 'after')).toEqual({ label: 'final', points: null, same: 0 });
  });

  it('words what a set lost when a correction gave it to a class again', () => {
    const given = (before: object, after: object = { label: 'final', points: [fan] }) =>
      entry({ action: 'corrected', reason: 'Read again', before, after });
    const full = given({ label: 'final', points: [eco] });
    expect(historyAction(full, t)).toBe(
      'Set used again, old Final label and change points dropped',
    );
    expect(historyAction(given({ label: 'final', points: [] }), t)).toBe(
      'Set used again, old Final label and review dropped',
    );
    expect(historyAction(given({ label: 'develop' }), t)).toBe(
      'Set used again, old Develop label dropped',
    );
    // Both labels stand, also when the word is the same, with the points of each side.
    expect(reviewSide(full, 'before')).toEqual({ label: 'final', points: [eco], same: 0 });
    expect(reviewSide(full, 'after')).toEqual({ label: 'final', points: [fan], same: 0 });
    expect(reviewReason(full, t)).toBe('Read again');
    // The rows of several classes are folded: the closed row tells it.
    const cls = makeEntry({ entityType: 'class', action: 'corrected', before: {}, after: {} });
    expect(operationAction([cls, cls, full, full], t)).toBe(
      'ID corrected. Set used again, old Final label and change points dropped',
    );
    expect(operationAction([cls, cls], t)).toBe('ID corrected');
  });
});
