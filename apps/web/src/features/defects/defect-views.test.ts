import { describe, expect, it } from '@jest/globals';
import { activeDefectView, defectQuickViews, statusesOfView } from './defect-views';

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
