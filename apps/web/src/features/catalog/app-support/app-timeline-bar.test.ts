import { describe, expect, it } from '@jest/globals';
import { makeVersion } from '../test-fixtures';
import { barSegments, todayBetweenColours } from './app-timeline-bar';
import type { AppTimeline } from './app-timeline-model';

const timeline = (band: AppTimeline['band'], todayAfter = 1): AppTimeline => ({
  stops: [1, 2, 3, 4].map((id) => ({ version: makeVersion(id, `1.${id}`), marks: [] })),
  todayAfter,
  band,
});
const planned = (from: number) => ({ from, status: 'planned', version: `1.${from + 1}` }) as const;

describe('barSegments', () => {
  it('covers every version once: grey, then the plan or the support', () => {
    expect(barSegments(timeline(planned(2)))).toEqual([
      { from: 0, span: 2, look: 'none' },
      { from: 2, span: 2, look: 'planned' },
    ]);
    expect(barSegments(timeline({ from: 3, status: 'supported', version: '1.4' }))).toEqual([
      { from: 0, span: 3, look: 'none' },
      { from: 3, span: 1, look: 'supported' },
    ]);
  });

  it('has one colour from the first version on, and one grey bar without a plan', () => {
    expect(barSegments(timeline(planned(0)))).toEqual([{ from: 0, span: 4, look: 'planned' }]);
    expect(barSegments(timeline(null))).toEqual([{ from: 0, span: 4, look: 'none' }]);
  });
});

describe('todayBetweenColours', () => {
  it('is true only where the colours meet', () => {
    expect(todayBetweenColours(timeline(planned(2), 1))).toBe(true);
    expect(todayBetweenColours(timeline(planned(2), 2))).toBe(false);
    expect(todayBetweenColours(timeline(planned(0), -1))).toBe(false);
    expect(todayBetweenColours(timeline(null))).toBe(false);
  });
});
