import { describe, expect, it } from '@jest/globals';
import {
  createTimeEntrySchema,
  MAX_TIME_ENTRY_MINUTES,
  MAX_TIME_ENTRY_NOTE,
  setResultSchema,
  TIME_ENTRY_KINDS,
  TIME_ENTRY_LABELS,
} from '../src';

describe('createTimeEntrySchema', () => {
  it('accepts a kind, whole minutes, a note and a day', () => {
    const parsed = createTimeEntrySchema.parse({
      kind: 'setup',
      minutes: 30,
      note: 'Flash the units',
      date: '2026-12-07',
    });
    expect(parsed).toEqual({
      kind: 'setup',
      minutes: 30,
      note: 'Flash the units',
      date: '2026-12-07',
    });
  });

  it('turns a blank note into none', () => {
    expect(createTimeEntrySchema.parse({ kind: 'setup', minutes: 5, note: '   ' }).note).toBeNull();
  });

  it('makes note and date optional', () => {
    expect(createTimeEntrySchema.parse({ kind: 'other', minutes: 1 })).toMatchObject({
      kind: 'other',
      minutes: 1,
    });
  });

  it.each([
    { kind: 'setup', minutes: 0 },
    { kind: 'setup', minutes: MAX_TIME_ENTRY_MINUTES + 1 },
    { kind: 'setup', minutes: 2.5 },
    { kind: 'nap', minutes: 5 },
    { kind: 'setup' },
    { kind: 'setup', minutes: 5, date: '7/12/2026' },
    { kind: 'setup', minutes: 5, note: 'x'.repeat(MAX_TIME_ENTRY_NOTE + 1) },
  ])('refuses %j', (body) => {
    expect(createTimeEntrySchema.safeParse(body).success).toBe(false);
  });

  it('names every kind', () => {
    for (const kind of TIME_ENTRY_KINDS) expect(TIME_ENTRY_LABELS[kind]).toBeTruthy();
  });
});

describe('waiting time of a result', () => {
  it('is whole seconds up to ten days, or null to clear it', () => {
    expect(setResultSchema.parse({ status: 'ok', waitingSec: 90 }).waitingSec).toBe(90);
    expect(setResultSchema.parse({ status: 'ok', waitingSec: null }).waitingSec).toBeNull();
    for (const waitingSec of [-1, 1.5, 864_001]) {
      expect(setResultSchema.safeParse({ status: 'ok', waitingSec }).success).toBe(false);
    }
  });
});
