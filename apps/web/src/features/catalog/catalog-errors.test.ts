import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ApiError } from '@/services/client';
import {
  changedDetails,
  codeTakenText,
  inUseDetails,
  isSameSet,
  periodOverlapText,
  setLabelDetails,
  sizeRetiredText,
  sizeTakenText,
} from './catalog-errors';
import { freezeToday } from './test-fixtures';

const t = (text: string, values: object = {}) =>
  text.replace(/\{(\w+)\}/g, (_m, key: string) => String((values as Record<string, unknown>)[key]));

describe('catalog errors', () => {
  beforeEach(() => void freezeToday());
  afterEach(() => void jest.useRealTimers());

  it('words a taken code and size with the value from the server', () => {
    expect(codeTakenText(new ApiError(409, 'CATALOG_CODE_TAKEN', '', { code: 'ACU25X' }), t)).toBe(
      'ACU25X is already in the catalog',
    );
    expect(sizeTakenText(new ApiError(409, 'CATALOG_SIZE_TAKEN', '', { size: 71 }), t)).toBe(
      'Class 71 is already in the list',
    );
    expect(sizeRetiredText(new ApiError(422, 'CATALOG_SIZE_RETIRED', ''), t)).toMatch(/retired/);
  });

  it('gives the details of a changed record and of one in use', () => {
    expect(inUseDetails(new ApiError(409, 'CATALOG_IN_USE', '', { count: 3 }))).toEqual({
      count: 3,
    });
    expect(changedDetails(new ApiError(409, 'CATALOG_CHANGED', ''))).toEqual({});
  });

  it('words an overlap with the days that fit, as plain dates', () => {
    const overlap = (details?: object) =>
      periodOverlapText(new ApiError(409, 'CATALOG_PERIOD_OVERLAP', '', details), t);
    expect(overlap({ earliestStart: '2026-12-02', latestStart: '2026-12-10' })).toMatch(
      /from Dec 2, 2026 to Dec 10, 2026/,
    );
    expect(overlap({ earliestStart: null, latestStart: '2026-12-10' })).toMatch(
      /Choose Dec 10, 2026 or an earlier day/,
    );
    expect(overlap()).toBe('This date overlaps another period of the class.');
    // Today is Dec 22 here; the server allows the day somebody else may have already.
    expect(overlap({ earliestStart: '2026-12-12', latestStart: '2026-12-23' })).toMatch(
      /from Dec 12, 2026 to Dec 22, 2026/,
    );
    expect(overlap({ earliestStart: null, latestStart: '2026-12-23' })).toMatch(
      /Choose Dec 22, 2026 or an earlier day/,
    );
    expect(overlap({ earliestStart: '2026-12-23', latestStart: '2026-12-23' })).toBe(
      'This date overlaps another period of the class.',
    );
  });

  it('gives the label the IDs have already', () => {
    const details = { label: 'final', classCodes: ['ACU25X'], classCount: 1 };
    expect(setLabelDetails(new ApiError(409, 'CATALOG_SET_LABEL', '', details))).toEqual(details);
    expect(isSameSet(new ApiError(422, 'CATALOG_SAME_SET', ''))).toBe(true);
  });

  it('leaves every other error alone', () => {
    const other = new ApiError(500, 'INTERNAL', '');
    expect(codeTakenText(other, t)).toBeNull();
    expect(sizeTakenText(new Error('x'), t)).toBeNull();
    expect(sizeRetiredText(other, t)).toBeNull();
    expect(changedDetails(other)).toBeNull();
    expect(inUseDetails(other)).toBeNull();
    expect(periodOverlapText(other, t)).toBeNull();
    expect(setLabelDetails(other)).toBeNull();
  });
});
