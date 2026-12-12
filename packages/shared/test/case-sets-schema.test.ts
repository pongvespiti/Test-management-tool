import { describe, expect, it } from '@jest/globals';
import {
  addRunCasesSchema,
  caseSetCasesSchema,
  createCaseSetSchema,
  listCaseSetsQuerySchema,
  MAX_CASE_SET_CASES,
} from '../src';

describe('case set schemas', () => {
  it('creates with an empty case list by default and trims the name', () => {
    expect(createCaseSetSchema.parse({ suiteId: '3', name: '  Smoke ' })).toEqual({
      suiteId: 3,
      name: 'Smoke',
      caseIds: [],
    });
  });

  it('refuses an empty name, an empty case list to add, and too many cases', () => {
    expect(createCaseSetSchema.safeParse({ suiteId: 3, name: ' ' }).success).toBe(false);
    expect(caseSetCasesSchema.safeParse({ caseIds: [] }).success).toBe(false);
    const many = Array.from({ length: MAX_CASE_SET_CASES + 1 }, (_, i) => i + 1);
    expect(caseSetCasesSchema.safeParse({ caseIds: many }).success).toBe(false);
  });

  it('reads the suite filter and the run selection by set', () => {
    expect(listCaseSetsQuerySchema.parse({ suiteId: '4' })).toEqual({ suiteId: 4 });
    expect(listCaseSetsQuerySchema.parse({})).toEqual({});
    expect(addRunCasesSchema.parse({ caseSetId: '7' })).toMatchObject({ caseSetId: 7 });
  });
});
