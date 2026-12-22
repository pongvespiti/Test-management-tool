import { afterEach, describe, expect, it } from '@jest/globals';
import { translate } from '@/lib/i18n';
import { setCurrentLocale } from '@/lib/i18n/current';
import { currentPeriodOf, matchLines, periodText } from './set-text';
import { makeClass, makeClassWithSets, makeModel, makePeriod, makeSet } from './test-fixtures';

const t = (text: string, values?: Parameters<typeof translate>[2]) => translate('en', text, values);
const period = (validFrom: string | null, validTo: string | null) =>
  periodText({ validFrom, validTo }, t);

describe('periodText', () => {
  afterEach(() => setCurrentLocale('en'));

  it('shows the dates as they were recorded, whatever the time zone', () => {
    expect(period('2026-12-08', null)).toBe('Dec 8, 2026 – now');
    expect(period('2026-11-14', '2026-11-26')).toBe('Nov 14 – Nov 26, 2026');
    expect(period('2025-12-31', '2026-01-01')).toBe('Dec 31, 2025 – Jan 1, 2026');
    expect(period(null, '2026-01-01')).toBe('Start not known – Jan 1, 2026');
    expect(period(null, null)).toBe('Start not known – now');
  });

  it('writes them in Thai', () => {
    setCurrentLocale('th');
    const th = (text: string) => translate('th', text);
    expect(periodText({ validFrom: '2026-12-08', validTo: null }, th)).toBe(
      '8 ธ.ค. 2026 – ปัจจุบัน',
    );
  });
});

describe('matchLines', () => {
  it('puts classes with the same ID in the same place together', () => {
    const other = makePeriod({ set: makeSet({ id: 42, swIndoor: 'SW-4121' }) });
    const model = makeModel({
      classes: [
        makeClassWithSets([makePeriod()]),
        makeClassWithSets([makePeriod()], { size: 35 }),
        makeClassWithSets([other], { size: 50 }),
        makeClass({ size: 60 }),
      ],
    });
    expect(matchLines(model, 'sw-412')).toEqual([
      { sizes: [25, 35], place: 'swIndoor', id: 'SW-4120' },
      { sizes: [50], place: 'swIndoor', id: 'SW-4121' },
    ]);
    expect(matchLines(model, '')).toEqual([]);
  });
});

describe('currentPeriodOf', () => {
  it('is the period without an end', () => {
    const ended = makePeriod({ id: 1, validTo: '2026-12-08' });
    const current = makePeriod({ id: 2 });
    expect(currentPeriodOf({ periods: [current, ended] })).toBe(current);
    expect(currentPeriodOf({ periods: [] })).toBeNull();
  });
});
