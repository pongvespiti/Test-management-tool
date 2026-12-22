import { describe, expect, it } from '@jest/globals';
import {
  approveReviewSchema,
  catalogHistoryQuerySchema,
  createCatalogClassSchema,
  createUserSchema,
  idCsv,
  idSchema,
  MAX_ID,
  personCsv,
  teamCsv,
  updateUserSchema,
} from '../src/index';

describe('record ids', () => {
  it('stop at what the database can hold', () => {
    expect(idSchema.parse(String(MAX_ID))).toBe(MAX_ID);
    for (const id of [MAX_ID + 1, 99_999_999_999, 0, -1, 1.5]) {
      expect([id, idSchema.safeParse(id).success]).toEqual([id, false]);
    }
  });

  it.each([
    ['a list of ids', idCsv, `3,${MAX_ID + 1}`],
    ['fixing teams', teamCsv, `none,${MAX_ID + 1}`],
    ['people', personCsv, `none,${MAX_ID + 1}`],
    ['a filter of the catalog history', catalogHistoryQuerySchema, { entityId: MAX_ID + 1 }],
    ['the size of a new class', createCatalogClassSchema, { sizeId: MAX_ID + 1 }],
    ['the approver of a review', approveReviewSchema, { topic: 'x', forUserId: MAX_ID + 1 }],
  ])('are refused when too big: %s', (_name, schema, value) => {
    expect(schema.safeParse(value).success).toBe(false);
  });

  it('name the approver of a review only as a real number', () => {
    const ok = (forUserId: unknown) =>
      approveReviewSchema.safeParse({ topic: 'x', forUserId }).success;
    expect([ok(5), ok('5'), ok(true)]).toEqual([true, false, false]);
  });

  it('keep lists of ids working', () => {
    expect(idCsv.parse('3, 8')).toEqual([3, 8]);
    expect(idCsv.safeParse('3,x').success).toBe(false);
    expect(teamCsv.parse('none,3')).toEqual(['none', 3]);
  });
});

describe('server team of an account', () => {
  it('is off for a new account and untouched when a change does not name it', () => {
    const user = { username: 'sam', displayName: 'Sam', password: 'Initial123' };
    expect(createUserSchema.parse(user).isServerTeam).toBe(false);
    expect(updateUserSchema.parse({ displayName: 'Sam' })).toEqual({ displayName: 'Sam' });
    expect(updateUserSchema.parse({ isServerTeam: true })).toEqual({ isServerTeam: true });
  });
});
