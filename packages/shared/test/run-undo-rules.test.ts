import { describe, expect, it } from '@jest/globals';
import { can, undoResultsSchema, bulkResultSchema, ngNeedsText } from '../src';

describe('rules of the run page', () => {
  it('needs a text for NG: an actual result or a note of an NG step', () => {
    expect(ngNeedsText({ status: 'ng', actualResult: ' ', stepResults: null })).toBe(true);
    expect(ngNeedsText({ status: 'ng', actualResult: 'No power', stepResults: null })).toBe(false);
    expect(
      ngNeedsText({
        status: 'ng',
        actualResult: null,
        stepResults: [{ status: 'ng', actual: 'x' }],
      }),
    ).toBe(false);
    expect(ngNeedsText({ status: 'ok', actualResult: null, stepResults: null })).toBe(false);
  });

  it('lets testers, leads and managers hand back a run', () => {
    for (const role of ['tester', 'lead', 'manager'] as const)
      expect(can(role, 'handBackRuns')).toBe(true);
    for (const role of ['viewer', 'developer'] as const)
      expect(can(role, 'handBackRuns')).toBe(false);
  });

  it('accepts the bulk scope and the undo body', () => {
    const bulk = { runCaseIds: [1], status: 'ng', scope: 'untested', actualResult: 'x' };
    expect(bulkResultSchema.parse(bulk)).toMatchObject({ scope: 'untested' });
    expect(bulkResultSchema.safeParse({ ...bulk, scope: 'some' }).success).toBe(false);
    expect(undoResultsSchema.safeParse({ resultIds: [] }).success).toBe(false);
    expect(undoResultsSchema.parse({ resultIds: [3], savedBy: 1 })).toEqual({
      resultIds: [3],
      savedBy: 1,
    });
  });
});
