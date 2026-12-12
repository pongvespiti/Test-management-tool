import { describe, expect, it } from '@jest/globals';
import { requirementParts } from './kpi-tiles';
import { dueLabel } from './topics-card';

describe('dashboard labels', () => {
  it('words the due date', () => {
    expect(dueLabel(-1)).toBe('Overdue by 1 day');
    expect(dueLabel(-3)).toBe('Overdue by 3 days');
    expect(dueLabel(0)).toBe('Due today');
    expect(dueLabel(2)).toBe('Due in 2 days');
  });

  it('lists the requirement states that have any', () => {
    expect(
      requirementParts({
        total: 3,
        passing: 2,
        failing: 0,
        inProgress: 0,
        notCovered: 1,
        needsReview: 0,
      }),
    ).toEqual(['2 passing', '1 not covered']);
  });
});
