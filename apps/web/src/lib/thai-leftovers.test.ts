import { afterEach, beforeEach, describe, expect, it } from '@jest/globals';
import { periodOf } from '@/features/dashboard/dashboard-format';
import { releasePeriod, scopeNote, personName } from '@/features/reports/report-format';
import { notSetLabel, dimensionLabel } from '@/features/reports/summary-format';
import { resultBreakdown } from '@/features/plans/plan-utils';
import { statusLabelOf } from '@/features/runs/run-cases';
import { emptyCounts, RESULT_LABELS } from '@tmt/shared';
import { formMessageText } from './forms';
import { setCurrentLocale } from './i18n/current';
import { translate } from './i18n';

/** Helpers that build a text outside React must follow the language in use. */
describe('texts built by plain helpers', () => {
  afterEach(() => setCurrentLocale('en'));

  it('stay English in English', () => {
    expect(statusLabelOf('untested', RESULT_LABELS)).toBe('Untested');
    expect(personName(null)).toBe('Unassigned');
    expect(releasePeriod({ startDate: null, endDate: null })).toBe('No dates');
    expect(notSetLabel()).toBe('(not set)');
    expect(periodOf({ startDate: null, endDate: null })).toBe('No test period set');
    expect(scopeNote('releases', false)).toMatch(/^Compares every release/);
    expect(resultBreakdown({ ...emptyCounts(), ok: 2, blocked: 1, untested: 3 })).toBe(
      '2 OK, 0 NG, 1 blocked, 3 untested',
    );
  });

  describe('in Thai', () => {
    beforeEach(() => setCurrentLocale('th'));

    it('say the result and person words in Thai', () => {
      expect(statusLabelOf('untested', RESULT_LABELS)).toBe('ยังไม่ทดสอบ');
      expect(personName(null)).toBe('ยังไม่มีผู้รับผิดชอบ');
      expect(notSetLabel()).toBe('(ไม่ได้ตั้ง)');
      expect(releasePeriod({ startDate: null, endDate: null })).toBe('ไม่ระบุวันที่');
      expect(periodOf({ startDate: null, endDate: null })).toBe('ยังไม่ได้ตั้งช่วงทดสอบ');
    });

    it('put the Thai subject into the scope note', () => {
      expect(scopeNote('defects', true)).toBe(
        'defect ถูกกรองตามรุ่นที่ปล่อยเท่านั้น ตัวกรองแผนไม่มีผลที่นี่',
      );
      expect(scopeNote('releases', false)).toContain('เปรียบเทียบทุกรุ่นที่ปล่อย');
    });

    it('count results in Thai', () => {
      expect(resultBreakdown({ ...emptyCounts(), ok: 2, blocked: 1, untested: 3 })).toBe(
        '2 OK, 0 NG, 1 ถูกบล็อก, 3 ยังไม่ทดสอบ',
      );
    });

    it('word a built-in report dimension in Thai and leave an environment label alone', () => {
      const data = {
        dimensions: [
          { key: 'suite', label: 'Sub-topic (suite)' },
          { key: '@FW version', label: 'FW version' },
        ],
      } as never;
      expect(dimensionLabel(data, 'suite')).toBe('หัวข้อย่อย (ชุดทดสอบ)');
      expect(dimensionLabel(data, '@FW version')).toBe('FW version');
    });
  });
});

describe('formMessageText', () => {
  const inLanguage =
    (locale: 'en' | 'th') => (text: string, values?: Record<string, string | number>) =>
      translate(locale, text, values);

  it('keeps an English message as it is', () => {
    expect(formMessageText('Required', inLanguage('en'))).toBe('Required');
    expect(formMessageText('Use at least 3 characters', inLanguage('en'))).toBe(
      'Use at least 3 characters',
    );
  });

  it('words a form message in Thai, numbered ones too', () => {
    const th = inLanguage('th');
    expect(formMessageText('Required', th)).toBe('จำเป็นต้องกรอก');
    expect(formMessageText('Use at least 3 characters', th)).toBe('ใช้อย่างน้อย 3 ตัวอักษร');
    expect(formMessageText('Must be at most 5', th)).toBe('ต้องไม่เกิน 5');
  });

  it('leaves a message with no Thai wording unchanged', () => {
    expect(formMessageText('Some schema message', inLanguage('th'))).toBe('Some schema message');
  });
});
