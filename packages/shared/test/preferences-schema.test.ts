import { describe, expect, it } from '@jest/globals';
import { preferencesSchema, RUN_LIST_PERCENT } from '../src';

describe('preferencesSchema', () => {
  it('accepts an empty body and each field on its own', () => {
    expect(preferencesSchema.parse({})).toEqual({});
    expect(preferencesSchema.parse({ deviceTableView: 'C' })).toEqual({ deviceTableView: 'C' });
    expect(preferencesSchema.parse({ runListPercent: 45 })).toEqual({ runListPercent: 45 });
  });

  it('takes null to clear a field', () => {
    expect(preferencesSchema.parse({ runListPercent: null, deviceTableView: null })).toEqual({
      runListPercent: null,
      deviceTableView: null,
    });
  });

  it('keeps the list share inside the limits the options publish', () => {
    const { min, max } = RUN_LIST_PERCENT;
    expect(preferencesSchema.safeParse({ runListPercent: min }).success).toBe(true);
    expect(preferencesSchema.safeParse({ runListPercent: max }).success).toBe(true);
    expect(preferencesSchema.safeParse({ runListPercent: min - 1 }).success).toBe(false);
    expect(preferencesSchema.safeParse({ runListPercent: max + 1 }).success).toBe(false);
  });

  it('refuses a fractional or non-numeric list share', () => {
    expect(preferencesSchema.safeParse({ runListPercent: 40.5 }).success).toBe(false);
    expect(preferencesSchema.safeParse({ runListPercent: '40' }).success).toBe(false);
  });
});
