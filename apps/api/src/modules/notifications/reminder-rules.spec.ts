import { describe, expect, it } from '@jest/globals';
import { dateKey, daysBefore, dueState, wholeDaysSince } from './reminder-rules.js';

describe('dueState', () => {
  it('is overdue before today', () => {
    expect(dueState('2026-12-01', '2026-12-02', 2)).toBe('overdue');
  });

  it('is due soon from today up to the days ahead, inclusive', () => {
    expect(dueState('2026-12-02', '2026-12-02', 2)).toBe('due_soon');
    expect(dueState('2026-12-04', '2026-12-02', 2)).toBe('due_soon');
  });

  it('is nothing further away', () => {
    expect(dueState('2026-12-05', '2026-12-02', 2)).toBeNull();
  });

  it('crosses month ends', () => {
    expect(dueState('2027-01-01', '2026-12-31', 2)).toBe('due_soon');
  });
});

describe('days held', () => {
  const now = new Date('2026-12-10T12:00:00.000Z');

  it('counts whole days', () => {
    expect(wholeDaysSince(new Date('2026-12-07T12:00:00.000Z'), now)).toBe(3);
    expect(wholeDaysSince(new Date('2026-12-07T13:00:00.000Z'), now)).toBe(2);
  });

  it('is never negative', () => {
    expect(wholeDaysSince(new Date('2026-12-11T00:00:00.000Z'), now)).toBe(0);
  });

  it('finds the moment some days earlier', () => {
    expect(daysBefore(now, 3).toISOString()).toBe('2026-12-07T12:00:00.000Z');
  });

  it('formats a date column value', () => {
    expect(dateKey(new Date('2026-12-10T00:00:00.000Z'))).toBe('2026-12-10');
  });
});
