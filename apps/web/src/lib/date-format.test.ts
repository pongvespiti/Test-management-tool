import { afterEach, describe, expect, it } from '@jest/globals';
import { formatLocalDate } from './date-format';
import { setCurrentLocale } from './i18n/current';
import { formatDate, formatDateSpan, formatDateTime, formatShortDate } from './format';

const DAY = new Date(2026, 11, 16, 14, 5);

describe('dates in the language in use', () => {
  afterEach(() => setCurrentLocale('en'));

  it('reads English as Dec 16, 2026', () => {
    expect(formatLocalDate(DAY, 'date')).toBe('Dec 16, 2026');
    expect(formatLocalDate(DAY, 'dayMonth')).toBe('Dec 16');
    expect(formatDate('2026-12-16')).toBe('Dec 16, 2026');
  });

  it('reads Thai as 16 ธ.ค. 2026: Thai month, A.D. year', () => {
    setCurrentLocale('th');
    expect(formatLocalDate(DAY, 'date')).toBe('16 ธ.ค. 2026');
    expect(formatLocalDate(DAY, 'dayMonth')).toBe('16 ธ.ค.');
    expect(formatDate('2026-12-16')).toBe('16 ธ.ค. 2026');
    expect(formatDateTime('2026-12-16T14:05:00')).toBe('16 ธ.ค. 2026 14:05');
    expect(formatDateSpan('2026-12-01', '2026-12-16')).toBe('1 ธ.ค. 2026 – 16 ธ.ค. 2026');
  });

  it('reads the day-first stamp as 16 Dec 2026, 14:05 and 16 ธ.ค. 2026 14:05', () => {
    expect(formatLocalDate(DAY, 'dateTimeDayFirst')).toBe('16 Dec 2026, 14:05');
    expect(formatLocalDate(DAY, 'dateTimeDayFirst', 'th')).toBe('16 ธ.ค. 2026 14:05');
  });

  it('can be asked for one language whatever the app shows', () => {
    setCurrentLocale('th');
    expect(formatLocalDate(DAY, 'date', 'en')).toBe('Dec 16, 2026');
  });

  it('leaves the year out of a short date in the current year', () => {
    const now = new Date(2026, 5, 1);
    expect(formatShortDate('2026-12-10', now)).toBe('Dec 10');
    expect(formatShortDate('2027-01-04', now)).toBe('Jan 4, 2027');
    setCurrentLocale('th');
    expect(formatShortDate('2026-12-10', now)).toBe('10 ธ.ค.');
    expect(formatShortDate(null, now)).toBe('—');
  });
});
