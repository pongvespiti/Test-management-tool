import { describe, expect, it } from '@jest/globals';
import { MAX_MATRIX_BUILDS, reportBuildMatrixQuerySchema } from '../src';

describe('reportBuildMatrixQuerySchema', () => {
  it('reads a list of build ids, once each', () => {
    expect(reportBuildMatrixQuerySchema.parse({ builds: '3,5,3,8' }).builds).toEqual([3, 5, 8]);
  });

  it('takes an optional suite', () => {
    expect(reportBuildMatrixQuerySchema.parse({ builds: '1,2', suiteId: '7' }).suiteId).toBe(7);
  });

  it('needs at least two builds', () => {
    expect(reportBuildMatrixQuerySchema.safeParse({ builds: '4' }).success).toBe(false);
    expect(reportBuildMatrixQuerySchema.safeParse({ builds: '4,4' }).success).toBe(false);
  });

  it('refuses more builds than the limit', () => {
    const many = Array.from({ length: MAX_MATRIX_BUILDS + 1 }, (_, i) => i + 1).join(',');
    expect(reportBuildMatrixQuerySchema.safeParse({ builds: many }).success).toBe(false);
  });

  it('refuses anything that is not a list of ids', () => {
    for (const builds of ['', 'a,b', '1,,2', '0,1', '1;2']) {
      expect(reportBuildMatrixQuerySchema.safeParse({ builds }).success).toBe(false);
    }
  });
});
