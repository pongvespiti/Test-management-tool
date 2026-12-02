import { describe, expect, it } from '@jest/globals';
import { makeDefectItem } from '../runs/test-fixtures';
import { groupQueue, selectedRow } from './defect-queue-model';

const order = ['new', 'open', 'in_progress', 'resolved'] as const;
const a = makeDefectItem({ id: 1, status: 'open' });
const b = makeDefectItem({ id: 2, status: 'new' });
const c = makeDefectItem({ id: 3, status: 'open' });

describe('groupQueue', () => {
  it('groups by status in the server order and keeps the row order', () => {
    const groups = groupQueue([a, b, c], order, 'status');
    expect(groups.map((g) => [g.status, g.items.map((d) => d.id)])).toEqual([
      ['new', [2]],
      ['open', [1, 3]],
    ]);
  });

  it('makes one list without a status, and none for no rows', () => {
    expect(groupQueue([a, b], order, 'none')).toEqual([{ status: null, items: [a, b] }]);
    expect(groupQueue([], order, 'none')).toEqual([]);
    expect(groupQueue([], order, 'status')).toEqual([]);
  });
});

describe('selectedRow', () => {
  const groups = groupQueue([a, b, c], order, 'status');
  it('keeps the picked row while it is on the page, else the first one shown', () => {
    expect(selectedRow(groups, 3)?.id).toBe(3);
    expect(selectedRow(groups, 99)?.id).toBe(2);
    expect(selectedRow(groups, null)?.id).toBe(2);
    expect(selectedRow([], 1)).toBeNull();
  });
});
