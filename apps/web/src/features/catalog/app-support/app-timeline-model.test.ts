import { describe, expect, it } from '@jest/globals';
import { makeSupport, makeSupportEntry, makeVersion } from '../test-fixtures';
import { planChanges } from './app-plan-changes';
import { appTimeline } from './app-timeline-model';

const released = (id: number, name: string) => makeVersion(id, name, { releasedOn: '2026-12-01' });
const V4 = released(4, '1.1.4');
const V5 = released(5, '1.1.5');
const V6 = released(6, '1.1.6');
const V7 = released(7, '1.1.7');
const V8 = makeVersion(8, '1.1.8');
const V9 = makeVersion(9, '1.1.9');
const V10 = makeVersion(10, '1.1.10');
const ALL = [V4, V5, V6, V7, V8, V9, V10];
const names = (t: ReturnType<typeof appTimeline>) => t!.stops.map((s) => s.version.name);

describe('appTimeline', () => {
  it('runs from the second newest released version to the first one to come', () => {
    const timeline = appTimeline(ALL, null, []);
    expect(names(timeline)).toEqual(['1.1.6', '1.1.7', '1.1.8']);
    expect(timeline!.todayAfter).toBe(1);
    expect(timeline!.band).toBeNull();
  });

  it('reaches to every version that the plan or the history names', () => {
    const changes = planChanges([
      makeSupportEntry(1, null, ['planned', V5]),
      makeSupportEntry(2, ['planned', V5], ['planned', V10]),
    ]);
    const timeline = appTimeline(ALL, makeSupport('planned', V10), changes);
    expect(names(timeline)).toEqual(['1.1.5', '1.1.6', '1.1.7', '1.1.8', '1.1.9', '1.1.10']);
    expect(timeline!.band).toEqual({ from: 5, status: 'planned', version: '1.1.10' });
    expect(timeline!.stops[0]!.marks).toEqual([
      expect.objectContaining({ no: 1, words: 'first_plan', newest: false }),
    ]);
    expect(timeline!.stops[5]!.marks).toEqual([
      expect.objectContaining({ no: 2, words: 'moved_later', newest: true }),
    ]);
  });

  it('shows a retired version only when it is named, and does not count it', () => {
    const retired = { ...V7, retired: true };
    const versions = [V5, V6, retired, V8];
    expect(names(appTimeline(versions, null, []))).toEqual(['1.1.5', '1.1.6', '1.1.8']);
    expect(names(appTimeline(versions, makeSupport('supported', retired), []))).toEqual([
      '1.1.5',
      '1.1.6',
      '1.1.7',
      '1.1.8',
    ]);
  });

  it('leaves a deleted version out, though its change keeps its number', () => {
    const changes = planChanges([
      makeSupportEntry(1, null, ['planned', { id: 99, name: '1.0.1' }]),
      makeSupportEntry(2, ['planned', { id: 99, name: '1.0.1' }], ['planned', V8]),
    ]);
    const timeline = appTimeline(ALL, makeSupport('planned', V8), changes);
    expect(timeline!.stops.flatMap((s) => s.marks.map((m) => m.no))).toEqual([2]);
    expect(changes.map((c) => c.no)).toEqual([2, 1]);
  });

  it('puts today before the first version when none is released', () => {
    expect(appTimeline([V8, V9], null, [])!.todayAfter).toBe(-1);
  });

  it('draws a supported band from the since version, and nothing without a version', () => {
    expect(appTimeline(ALL, makeSupport('supported', V6), [])!.band).toEqual({
      from: 0,
      status: 'supported',
      version: '1.1.6',
    });
    expect(appTimeline([], makeSupport('not_planned'), [])).toBeNull();
  });
});
