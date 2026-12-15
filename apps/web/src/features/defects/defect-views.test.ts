import { describe, expect, it } from '@jest/globals';
import { activeDefectView, defectQuickViews, statusesOfView, stuckQuickView } from './defect-views';

const VIEWS = [
  { id: 'open' as const, statuses: ['new', 'open', 'reopened'] as const },
  { id: 'in_progress' as const, statuses: ['in_progress'] as const },
  { id: 'closed' as const, statuses: ['closed', 'rejected'] as const },
].map((v) => ({ id: v.id, statuses: [...v.statuses] }));

describe('defect quick views', () => {
  it('puts "All" first and counts each view from the status counts', () => {
    expect(defectQuickViews(VIEWS, { new: 2, open: 1, reopened: 1, closed: 3 })).toEqual([
      { id: 'all', label: 'All', count: 7 },
      { id: 'open', label: 'Open', count: 4 },
      { id: 'in_progress', label: 'In progress', count: 0 },
      { id: 'closed', label: 'Closed', count: 3 },
    ]);
  });

  it('leaves the counts out while they load', () => {
    expect(defectQuickViews(VIEWS).map((v) => v.count)).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
  });

  it('finds the view the status filter matches, in any order', () => {
    expect(activeDefectView(VIEWS, [])).toBe('all');
    expect(activeDefectView(VIEWS, ['reopened', 'new', 'open'])).toBe('open');
    expect(activeDefectView(VIEWS, ['new'])).toBeNull();
  });

  it('gives the statuses of a view, none for "All"', () => {
    expect(statusesOfView(VIEWS, 'closed')).toEqual(['closed', 'rejected']);
    expect(statusesOfView(VIEWS, 'all')).toEqual([]);
  });
});

describe('stuck view', () => {
  it('is an orange pill with the project days and the count', () => {
    expect(stuckQuickView(3, 2)).toEqual({
      id: 'stuck',
      label: 'Stuck > {n} days',
      labelValues: { n: 3 },
      count: 2,
      tone: 'warning',
    });
  });

  it('is the pressed pill while the Stuck view is on', () => {
    expect(activeDefectView(VIEWS, [], true)).toBe('stuck');
    expect(activeDefectView(VIEWS, ['new'], true)).toBe('stuck');
    expect(activeDefectView(VIEWS, [], false)).toBe('all');
  });
});
