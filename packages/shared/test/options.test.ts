import { describe, expect, it } from '@jest/globals';
import { MAX_ENV_ROWS, TEST_PLAN_RESULTS, TOPIC_SUMMARY_RESULTS, createRunSchema } from '../src';

describe('option lists', () => {
  it('lists the report results and adds "-" for test-plan rows', () => {
    expect(TOPIC_SUMMARY_RESULTS).toEqual([
      'PASS',
      'PASS WITH CONDITION',
      'NOT PASS',
      'IN PROGRESS',
      'NOT STARTED',
    ]);
    expect(TEST_PLAN_RESULTS).toEqual([...TOPIC_SUMMARY_RESULTS, '-']);
  });

  it('caps environment rows at MAX_ENV_ROWS', () => {
    const row = (i: number) => ({ label: `L${i}`, value: 'v' });
    const base = { suiteId: 1, code: 'R1' };
    const ok = Array.from({ length: MAX_ENV_ROWS }, (_, i) => row(i));
    expect(createRunSchema.safeParse({ ...base, environment: ok }).success).toBe(true);
    expect(
      createRunSchema.safeParse({ ...base, environment: [...ok, row(MAX_ENV_ROWS)] }).success,
    ).toBe(false);
  });
});
