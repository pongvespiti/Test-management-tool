import { describe, expect, it } from '@jest/globals';
import { runResult } from './generated.js';

describe('runResult', () => {
  it('uses the judgement when set, else the case results', () => {
    expect(runResult('pass_with_condition', ['ng'])).toBe('pass');
    expect(runResult('not_pass', [])).toBe('not_pass');
    expect(runResult(null, ['ok', 'ng', 'untested'])).toBe('not_pass');
    expect(runResult(null, ['untested', 'untested'])).toBe('not_started');
    expect(runResult(null, ['ok', 'blocked'])).toBe('in_progress');
    expect(runResult(null, ['ok', 'na', 'nt'])).toBe('pass');
  });
});
