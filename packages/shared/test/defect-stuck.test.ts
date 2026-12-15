import { describe, expect, it } from '@jest/globals';
import {
  DEFECT_SORTS,
  MAX_DEFECT_STUCK_DAYS,
  MIN_DEFECT_STUCK_DAYS,
  canBeStuck,
  defectAgeDays,
  defectFacetsQuerySchema,
  isDefectStuck,
  listDefectsQuerySchema,
  stuckCutoff,
  updateProjectSchema,
} from '../src';

const NOW = new Date('2026-12-15T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000);

describe('defect age', () => {
  it('counts whole days since the report and never goes below zero', () => {
    expect(defectAgeDays(daysAgo(0.5), NOW)).toBe(0);
    expect(defectAgeDays(daysAgo(6.9).toISOString(), NOW)).toBe(6);
    expect(defectAgeDays(daysAgo(-1), NOW)).toBe(0);
  });

  it('puts the cutoff N days before now', () => {
    expect(stuckCutoff(3, NOW).toISOString()).toBe('2026-12-12T12:00:00.000Z');
  });

  it('is stuck only when open longer than N days and not closed or rejected', () => {
    expect(isDefectStuck({ status: 'assigned', createdAt: daysAgo(4) }, 3, NOW)).toBe(true);
    expect(isDefectStuck({ status: 'resolved', createdAt: daysAgo(4) }, 3, NOW)).toBe(true);
    expect(isDefectStuck({ status: 'open', createdAt: daysAgo(3) }, 3, NOW)).toBe(false);
    expect(isDefectStuck({ status: 'closed', createdAt: daysAgo(10) }, 3, NOW)).toBe(false);
    expect(isDefectStuck({ status: 'rejected', createdAt: daysAgo(10) }, 3, NOW)).toBe(false);
    expect(canBeStuck('reopened')).toBe(true);
  });
});

describe('defect list query: stuck, unassigned, oldest', () => {
  it('reads the stuck flag', () => {
    expect(listDefectsQuerySchema.parse({ stuck: '1' }).stuck).toBe(true);
    expect(listDefectsQuerySchema.parse({ stuck: 'false' }).stuck).toBe(false);
    expect(listDefectsQuerySchema.parse({}).stuck).toBeUndefined();
    expect(defectFacetsQuerySchema.parse({ stuck: 'true' }).stuck).toBe(true);
  });

  it('accepts "none" for defects with no assignee', () => {
    expect(listDefectsQuerySchema.parse({ assigneeId: 'none,3' }).assigneeId).toEqual(['none', 3]);
    expect(listDefectsQuerySchema.safeParse({ assigneeId: 'nobody' }).success).toBe(false);
  });

  it('sorts oldest first on request', () => {
    expect(DEFECT_SORTS).toContain('oldest');
    expect(DEFECT_SORTS[0]).toBe('updated');
    expect(listDefectsQuerySchema.parse({ sort: 'oldest' }).sort).toBe('oldest');
  });
});

describe('project stuck days setting', () => {
  it('keeps the number within the limits', () => {
    const ok = (n: number) => updateProjectSchema.safeParse({ defectStuckDays: n }).success;
    expect(ok(MIN_DEFECT_STUCK_DAYS)).toBe(true);
    expect(ok(MAX_DEFECT_STUCK_DAYS)).toBe(true);
    expect(ok(MIN_DEFECT_STUCK_DAYS - 1)).toBe(false);
    expect(ok(MAX_DEFECT_STUCK_DAYS + 1)).toBe(false);
    expect(ok(2.5)).toBe(false);
  });
});
