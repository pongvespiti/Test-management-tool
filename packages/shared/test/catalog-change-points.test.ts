import { describe, expect, it } from '@jest/globals';
import {
  CATALOG_LIMITS,
  catalogReviewValues,
  changePointEffect,
  checkCatalogChangePoints,
  finaliseCatalogSetSchema,
  type CatalogChangePointDraft,
} from '../src';

const ECO = 1;
const TURBO = 2;
const DRY = 3;

const point = (change: Partial<CatalogChangePointDraft> = {}): CatalogChangePointDraft => ({
  text: 'Eco can be switched on from the app',
  decision: 'test_again',
  reason: 'The app sends a new command',
  functions: [{ functionId: ECO, controlPaths: ['app'] }],
  ...change,
});

describe('changePointEffect', () => {
  it('has nothing to test again without a point', () => {
    expect(changePointEffect([])).toEqual({
      counts: { test_again: 0, no_new_test: 0 },
      testAgain: { app: [], remote: [] },
    });
  });

  it('keeps App and Remote apart and counts the points by decision', () => {
    const both: CatalogChangePointDraft['functions'] = [
      { functionId: TURBO, controlPaths: ['app', 'remote'] },
      { functionId: ECO, controlPaths: ['remote'] },
    ];
    const fan = point({ decision: 'no_new_test', functions: [] });
    expect(changePointEffect([point(), point({ functions: both }), fan])).toEqual({
      counts: { test_again: 2, no_new_test: 1 },
      testAgain: { app: [ECO, TURBO], remote: [TURBO, ECO] },
    });
  });

  it('names a function once, however many points touch it', () => {
    expect(changePointEffect([point(), point()]).testAgain).toEqual({ app: [ECO], remote: [] });
  });

  it('lets Test again win over No new test, whichever comes first', () => {
    const noNewTest = point({
      decision: 'no_new_test',
      functions: [
        { functionId: ECO, controlPaths: ['app', 'remote'] },
        { functionId: DRY, controlPaths: ['app'] },
      ],
    });
    for (const points of [
      [point(), noNewTest],
      [noNewTest, point()],
    ]) {
      expect(changePointEffect(points).testAgain).toEqual({ app: [ECO], remote: [] });
    }
  });

  it('leaves out a point that has no decision yet', () => {
    expect(changePointEffect([point({ decision: null })])).toEqual(changePointEffect([]));
  });
});

const longText = 'a'.repeat(CATALOG_LIMITS.maxChangePointText + 1);
const longReason = 'a'.repeat(CATALOG_LIMITS.maxReason + 1);
const noPath = [{ functionId: ECO, controlPaths: [] }];

describe('checkCatalogChangePoints', () => {
  it.each([
    ['one point', [point()], false],
    ['No new test without a function', [point({ decision: 'no_new_test', functions: [] })], false],
    ['the same function in two points', [point(), point()], false],
    ['nothing changed', [], true],
  ])('accepts %s', (_name, points, nothingChanged) => {
    const check = checkCatalogChangePoints(points, nothingChanged);
    expect(check).toEqual({ ok: true, list: null, points: points.map(() => []) });
    expect(accepts(points, nothingChanged)).toBe(true);
  });

  it.each([
    ['no point and no tick', [], false, 'nothing_chosen'],
    ['a point and the tick', [point()], true, 'both_chosen'],
    [
      'too many points',
      Array.from({ length: CATALOG_LIMITS.maxChangePoints + 1 }, () => point()),
      false,
      'too_many',
    ],
  ])('refuses a list with %s', (_name, points, nothingChanged, list) => {
    expect(checkCatalogChangePoints(points, nothingChanged)).toMatchObject({ ok: false, list });
    expect(accepts(points, nothingChanged)).toBe(false);
  });

  it.each([
    ['no text', { text: ' \n' }, ['text']],
    ['a text that is too long', { text: longText }, ['text']],
    ['a text the database refuses', { text: 'a\0b' }, ['text']],
    ['no reason', { reason: '' }, ['reason']],
    ['a reason that is too long', { reason: longReason }, ['reason']],
    ['no decision', { decision: null }, ['decision']],
    ['Test again without a function', { functions: [] }, ['functions']],
    ['a function without a path', { functions: noPath }, ['paths']],
    [
      'No new test with a function without a path',
      { decision: 'no_new_test' as const, functions: noPath },
      ['paths'],
    ],
    [
      'an empty card',
      { text: '', reason: '', decision: null, functions: [] },
      ['text', 'reason', 'decision'],
    ],
  ])('names what is missing: %s', (_name, change, missing) => {
    const points = [point(), point(change)];
    expect(checkCatalogChangePoints(points, false)).toEqual({
      ok: false,
      list: null,
      points: [[], missing],
    });
    expect(accepts(points, false)).toBe(false);
  });

  it('takes the longest texts, measured without the white space around them', () => {
    const longest = {
      text: ` ${longText.slice(1)} `,
      reason: ` ${longReason.slice(1)} `,
    };
    expect(checkCatalogChangePoints([point(longest)], false).ok).toBe(true);
    expect(accepts([point(longest)], false)).toBe(true);
  });
});

/** The server must say the same as the dialog. */
const accepts = (points: readonly CatalogChangePointDraft[], nothingChanged: boolean) =>
  finaliseCatalogSetSchema.safeParse({
    points,
    nothingChanged,
    updatedAt: '2026-12-20T10:00:00.000Z',
    classIds: [35],
  }).success;

describe('catalogReviewValues', () => {
  const set = {
    id: 9,
    swIndoor: 'SW-4120',
    swOutdoor: '',
    eepromIndoor: 'EE-2214',
    eepromOutdoor: '',
    label: 'final' as const,
    finalisedAt: '2026-12-20T10:00:00.000Z',
  };
  const ids = { swIndoor: 'SW-4120', swOutdoor: '', eepromIndoor: 'EE-2214', eepromOutdoor: '' };

  it('holds the IDs, the label and the points without what only the page needs', () => {
    const touched = { functionId: ECO, name: 'Eco', controlPaths: ['app' as const] };
    const stored = {
      id: 4,
      text: 'Eco',
      decision: 'test_again' as const,
      reason: 'New',
      functions: [{ ...touched, retired: false }],
    };
    expect(catalogReviewValues(set, [stored])).toEqual({
      ...ids,
      label: 'final',
      points: [{ text: 'Eco', decision: 'test_again', reason: 'New', functions: [touched] }],
    });
  });

  it('tells "nothing changed" (no points) from no review (no list)', () => {
    expect(catalogReviewValues(set, []).points).toEqual([]);
    expect(catalogReviewValues(set, null)).toEqual({ ...ids, label: 'final' });
  });
});
