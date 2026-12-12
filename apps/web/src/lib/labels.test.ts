import { afterEach, describe, expect, it } from '@jest/globals';
import { RESULT_SOURCE_LABELS as ENGLISH } from '@tmt/shared';
import { setCurrentLocale } from '@/lib/i18n/current';
import { CASE_STATUS_LABELS, RESULT_LABELS } from './labels';

describe('labels in the language in use', () => {
  afterEach(() => setCurrentLocale('en'));

  it('are the shared English words in English', () => {
    expect(CASE_STATUS_LABELS.draft).toBe('Draft');
    expect(Object.values(RESULT_LABELS)).toContain('OK w/ cond.');
  });

  it('are read in Thai when the language is Thai, and codes the team writes stay as they are', () => {
    setCurrentLocale('th');
    expect(CASE_STATUS_LABELS.draft).toBe('ฉบับร่าง');
    expect(RESULT_LABELS.ng).toBe('NG');
    expect(Object.values(RESULT_LABELS)).toContain('ถูกบล็อก');
  });

  it('leave the shared lists themselves in English', () => {
    setCurrentLocale('th');
    expect(ENGLISH.ui).toBe('Manual');
  });
});
