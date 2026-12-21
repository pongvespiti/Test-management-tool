import { afterEach, describe, expect, it } from '@jest/globals';
import { setCurrentLocale } from '@/lib/i18n/current';
import {
  formatBytes,
  formatDate,
  formatDateSpan,
  formatDateTime,
  formatUploadStamp,
  formatRelative,
  formatNumber,
  initials,
  joinPhrase,
  pluralize,
} from './format';

describe('format helpers', () => {
  it('joins a lead-in word to what follows without a gap only between two Thai words', () => {
    expect(joinPhrase('Group by', 'Status')).toBe('Group by Status');
    expect(joinPhrase('จัดกลุ่มตาม', 'สถานะ')).toBe('จัดกลุ่มตามสถานะ');
    expect(joinPhrase('จัดกลุ่มตาม', 'Build')).toBe('จัดกลุ่มตาม Build');
  });

  it('writes a date span with … for a missing side', () => {
    expect(formatDateSpan('2026-11-29', '2026-12-20')).toBe('Nov 29, 2026 – Dec 20, 2026');
    expect(formatDateSpan('2026-11-29', null)).toBe('Nov 29, 2026 – …');
    expect(formatDateSpan(null, undefined)).toBeNull();
  });

  it('formats dates and date-times, with a dash for missing values', () => {
    expect(formatDate('2026-10-21')).toBe('Oct 21, 2026');
    expect(formatDate(null)).toBe('—');
    expect(formatDate('not a date')).toBe('—');
    expect(formatDateTime('2026-10-21T14:05:00')).toBe('Oct 21, 2026 14:05');
  });

  it('writes the day-first upload stamp of the evidence mockup in both languages', () => {
    expect(formatUploadStamp('2026-12-16T10:42:00')).toBe('16 Dec 2026, 10:42');
    expect(formatUploadStamp('2026-12-06T09:05:00')).toBe('6 Dec 2026, 09:05');
    expect(formatUploadStamp(null)).toBe('—');
    expect(formatUploadStamp('not a date')).toBe('—');
    setCurrentLocale('th');
    try {
      expect(formatUploadStamp('2026-12-16T10:42:00')).toBe('16 ธ.ค. 2026 10:42');
    } finally {
      setCurrentLocale('en');
    }
  });

  it('writes relative times in the language in use', () => {
    const past = new Date(Date.now() - 3 * 24 * 3600 * 1000).toISOString();
    expect(formatRelative(past)).toBe('3 days ago');
    expect(formatRelative(null)).toBe('—');
    setCurrentLocale('th');
    try {
      expect(formatRelative(past)).toBe('3 วันที่แล้ว');
    } finally {
      setCurrentLocale('en');
    }
  });

  it('formats sizes and counts', () => {
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(25 * 1024 * 1024)).toBe('25 MB');
    expect(formatBytes(-1)).toBe('—');
    expect(pluralize(1, 'case')).toBe('1 case');
    expect(pluralize(1200, 'case')).toBe('1,200 cases');
    expect(pluralize(2, 'entry', 'entries')).toBe('2 entries');
    expect(formatNumber(1234567)).toBe('1,234,567');
  });

  it('derives avatar initials', () => {
    expect(initials('Somchai Jaidee')).toBe('SJ');
    expect(initials('admin')).toBe('AD');
    expect(initials('  ')).toBe('?');
  });

  describe('pluralize in Thai', () => {
    afterEach(() => setCurrentLocale('en'));

    it('uses one Thai word for every count', () => {
      setCurrentLocale('th');
      expect(pluralize(1, 'case')).toBe('1 เคส');
      expect(pluralize(1200, 'test run')).toBe('1,200 รอบทดสอบ');
    });

    it('keeps an English noun that has no Thai word', () => {
      setCurrentLocale('th');
      expect(pluralize(2, 'entry', 'entries')).toBe('2 entries');
    });
  });
});
