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
    expect(groups.map((g) => [g.key, g.items.map((d) => d.id)])).toEqual([
      ['new', [2]],
      ['open', [1, 3]],
    ]);
  });

  it('makes one list without a status, and none for no rows', () => {
    expect(groupQueue([a, b], order, 'none')).toEqual([
      { key: 'all', heading: null, items: [a, b] },
    ]);
    expect(groupQueue([], order, 'none')).toEqual([]);
    expect(groupQueue([], order, 'status')).toEqual([]);
  });
});

describe('groupQueue by assignee', () => {
  const zoe = { id: 7, username: 'zoe', displayName: 'Zoe Tester' };
  const ann = { id: 8, username: 'ann', displayName: 'Ann Tester' };
  it('lists people by name with unassigned last, rows in server order', () => {
    const rows = [
      makeDefectItem({ id: 1, assignee: null }),
      makeDefectItem({ id: 2, assignee: zoe }),
      makeDefectItem({ id: 3, assignee: ann }),
      makeDefectItem({ id: 4, assignee: zoe }),
    ];
    const groups = groupQueue(rows, order, 'assignee');
    expect(groups.map((g) => [g.key, g.items.map((d) => d.id)])).toEqual([
      ['user:8', [3]],
      ['user:7', [2, 4]],
      ['user:none', [1]],
    ]);
    expect(groups[2]!.heading).toEqual({ kind: 'assignee', user: null });
    expect(groups[0]!.heading).toEqual({ kind: 'assignee', user: ann });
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
