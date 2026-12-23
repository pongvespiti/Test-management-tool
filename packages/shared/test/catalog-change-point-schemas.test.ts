import { describe, expect, it } from '@jest/globals';
import {
  MAX_CATALOG_CHANGE_POINT_FUNCTIONS,
  finaliseCatalogSetSchema,
  reopenCatalogSetSchema,
  updateCatalogChangePointsSchema,
} from '../src';

const updatedAt = '2026-12-20T10:00:00.000Z';
const point = {
  text: ' Eco can be switched on from the app\nBefore, it could only be read ',
  decision: 'test_again',
  reason: ' The app sends a new command ',
  functions: [{ functionId: 1, controlPaths: ['remote', 'app', 'app'] }],
};
const stored = {
  text: 'Eco can be switched on from the app\nBefore, it could only be read',
  decision: 'test_again',
  reason: 'The app sends a new command',
  functions: [{ functionId: 1, controlPaths: ['app', 'remote'] }],
};

describe('finaliseCatalogSetSchema', () => {
  const body = { points: [point], updatedAt, classIds: [35, 50] };
  const ok = (change: object) => finaliseCatalogSetSchema.safeParse({ ...body, ...change }).success;

  it('stores trimmed texts and each path once, in one order', () => {
    expect(finaliseCatalogSetSchema.parse(body)).toEqual({
      points: [stored],
      nothingChanged: false,
      updatedAt,
      classIds: [35, 50],
    });
  });

  it('takes "nothing changed", and a set no class uses now', () => {
    const nothing = { nothingChanged: true, updatedAt, classIds: [] };
    expect(finaliseCatalogSetSchema.parse(nothing)).toEqual({ ...nothing, points: [] });
  });

  it.each([
    ['no time of the record the person saw', { updatedAt: undefined }],
    ['no word about the classes', { classIds: undefined }],
    ['a class twice', { classIds: [35, 35] }],
    ['a decision that does not exist', { points: [{ ...point, decision: 'maybe' }] }],
    [
      'a path that does not exist',
      { points: [withFunctions([{ functionId: 1, controlPaths: ['web'] }])] },
    ],
    [
      'a function twice in one point',
      {
        points: [
          withFunctions([
            { functionId: 1, controlPaths: ['app'] },
            { functionId: 1, controlPaths: ['remote'] },
          ]),
        ],
      },
    ],
    ['more functions than one point may name', { points: [withFunctions(manyFunctions(1))] }],
  ])('refuses %s', (_name, change) => {
    expect(ok(change)).toBe(false);
  });

  it('takes as many functions as one point may name', () => {
    expect(ok({ points: [withFunctions(manyFunctions(0))] })).toBe(true);
  });
});

function withFunctions(functions: object[]) {
  return { ...point, functions };
}

function manyFunctions(over: number) {
  return Array.from({ length: MAX_CATALOG_CHANGE_POINT_FUNCTIONS + over }, (_, i) => ({
    functionId: i + 1,
    controlPaths: ['app'],
  }));
}

describe('updateCatalogChangePointsSchema', () => {
  const body = { points: [{ ...point, id: 7 }, point], reason: ' Forgot Eco ', updatedAt };
  const ok = (change: object) =>
    updateCatalogChangePointsSchema.safeParse({ ...body, ...change }).success;

  it('tells the points that stay (id) from new ones (null)', () => {
    expect(updateCatalogChangePointsSchema.parse(body)).toEqual({
      points: [
        { ...stored, id: 7 },
        { ...stored, id: null },
      ],
      nothingChanged: false,
      reason: 'Forgot Eco',
      updatedAt,
    });
    expect(ok({ points: [], nothingChanged: true })).toBe(true);
  });

  it.each([
    ['no reason', { reason: ' ' }],
    ['no point and no tick', { points: [] }],
    ['points and the tick', { nothingChanged: true }],
    ['the same point twice', { points: [body.points[0], body.points[0]] }],
    ['Test again without a function', { points: [withFunctions([])] }],
  ])('refuses %s', (_name, change) => {
    expect(ok(change)).toBe(false);
  });
});

describe('reopenCatalogSetSchema', () => {
  it('needs a reason', () => {
    const body = { reason: ' Wrong set ', updatedAt };
    expect(reopenCatalogSetSchema.parse(body)).toEqual({ reason: 'Wrong set', updatedAt });
    expect(reopenCatalogSetSchema.safeParse({ ...body, reason: ' ' }).success).toBe(false);
  });
});
