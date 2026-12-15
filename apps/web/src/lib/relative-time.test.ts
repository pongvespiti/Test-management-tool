import { describe, expect, it } from '@jest/globals';
import { translate } from '@/lib/i18n';
import { RELATIVE_TIME_TEXTS, relativeTimeText } from './relative-time';

const NOW = Date.parse('2026-12-07T12:00:00Z');
const ago = (ms: number) => new Date(NOW - ms);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const en = (date: Date) =>
  relativeTimeText(date, NOW, (text, values) => translate('en', text, values));
const th = (date: Date) =>
  relativeTimeText(date, NOW, (text, values) => translate('th', text, values));

describe('relativeTimeText', () => {
  it('writes a short one-line phrase, rounding each unit down', () => {
    expect(en(ago(20_000))).toBe('just now');
    expect(en(ago(5 * MIN + 59_000))).toBe('5 min ago');
    expect(en(ago(11 * HOUR + 40 * MIN))).toBe('11 h ago');
    expect(en(ago(DAY))).toBe('1 day ago');
    expect(en(ago(3 * DAY + 5 * HOUR))).toBe('3 days ago');
    expect(en(ago(7 * DAY))).toBe('1 week ago');
    expect(en(ago(20 * DAY))).toBe('2 weeks ago');
    expect(en(ago(30 * DAY))).toBe('1 month ago');
    expect(en(ago(95 * DAY))).toBe('3 months ago');
    expect(en(ago(365 * DAY))).toBe('1 year ago');
    expect(en(ago(800 * DAY))).toBe('2 years ago');
  });

  it('reads a time a little in the future as just now', () => {
    expect(en(new Date(NOW + 5 * MIN))).toBe('just now');
  });

  it('writes the same phrases in Thai, without the word "about"', () => {
    expect(th(ago(20_000))).toBe('เมื่อสักครู่');
    expect(th(ago(11 * HOUR))).toBe('11 ชม. ที่แล้ว');
    expect(th(ago(3 * DAY))).toBe('3 วันที่แล้ว');
    expect(th(ago(70 * DAY))).toBe('2 เดือนที่แล้ว');
  });

  it('has a Thai word for every text it can show', () => {
    for (const text of RELATIVE_TIME_TEXTS)
      expect(translate('th', text, { count: 2 })).not.toBe(text);
  });
});
