import { describe, expect, it } from '@jest/globals';
import { createRunSchema, shownValue, updateRunSchema, updateTestPlanRowSchema } from '../src';

describe('test plan table contracts', () => {
  it('shows the typed value, else the generated one', () => {
    expect(shownValue('TEAM/IoT', 'Alice')).toBe('TEAM/IoT');
    expect(shownValue('  ', 'Alice')).toBe('Alice');
    expect(shownValue('', '')).toBe('');
  });

  it('keeps left-out fields and trims cells', () => {
    expect(updateTestPlanRowSchema.parse({ pic: ' - ', notTested: true })).toEqual({
      pic: '-',
      notTested: true,
    });
    expect(updateTestPlanRowSchema.safeParse({ subTopic: ' ' }).success).toBe(false);
    expect(updateTestPlanRowSchema.parse({ device: '' })).toEqual({ device: '' });
  });

  it('takes a report Doc No. on runs', () => {
    expect(
      createRunSchema.parse({ suiteId: 1, code: 'RA_01', reportDocNo: ' 26TR-1 ' }).reportDocNo,
    ).toBe('26TR-1');
    expect(updateRunSchema.parse({ reportDocNo: '' }).reportDocNo).toBeNull();
  });
});
