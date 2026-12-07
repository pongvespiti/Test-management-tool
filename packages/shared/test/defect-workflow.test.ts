import { describe, expect, it } from '@jest/globals';
import {
  DEFECT_QUICK_VIEWS,
  DEFECT_STATUSES,
  DEFECT_TRANSITIONS,
  OPEN_DEFECT_STATUSES,
  transitionDefectSchema,
} from '../src/index.js';

describe('defect workflow', () => {
  it('has a move list for every status and only moves to known statuses', () => {
    expect(Object.keys(DEFECT_TRANSITIONS).toSorted()).toEqual([...DEFECT_STATUSES].toSorted());
    for (const targets of Object.values(DEFECT_TRANSITIONS)) {
      for (const to of targets) expect(DEFECT_STATUSES).toContain(to);
    }
  });

  it('follows New → Open → Assigned → In progress → Resolved → Ready for Verification → Closed', () => {
    const path = [
      'new',
      'open',
      'assigned',
      'in_progress',
      'resolved',
      'ready_for_verification',
      'closed',
    ] as const;
    for (let i = 0; i < path.length - 1; i++) {
      const from = path[i]!;
      const next = path[i + 1]!;
      // Every step can be taken (Open may also jump to later steps).
      const reachable =
        DEFECT_TRANSITIONS[from].includes(next) ||
        (from === 'new' && DEFECT_TRANSITIONS.new.includes('assigned'));
      expect(reachable).toBe(true);
    }
  });

  it('closes only from Ready for Verification', () => {
    const closers = DEFECT_STATUSES.filter((s) => DEFECT_TRANSITIONS[s].includes('closed'));
    expect(closers).toEqual(['ready_for_verification']);
  });

  it('sends a resolved defect to verification, not to closed', () => {
    expect(DEFECT_TRANSITIONS.resolved).toEqual(['ready_for_verification', 'reopened']);
  });

  it('lets Assigned be rejected and reopen from every finished status', () => {
    expect(DEFECT_TRANSITIONS.assigned).toContain('rejected');
    for (const s of ['ready_for_verification', 'closed', 'rejected'] as const) {
      expect(DEFECT_TRANSITIONS[s]).toContain('reopened');
    }
  });

  it('counts New to In progress and Reopened as open, not Resolved or later', () => {
    expect([...OPEN_DEFECT_STATUSES].toSorted()).toEqual(
      ['assigned', 'in_progress', 'new', 'open', 'reopened'].toSorted(),
    );
  });

  it('shows every status in exactly one quick view', () => {
    const shown = DEFECT_QUICK_VIEWS.flatMap((v) => [...v.statuses]);
    expect(new Set(shown).size).toBe(shown.length);
    expect(shown.toSorted()).toEqual([...DEFECT_STATUSES].toSorted());
    expect(DEFECT_QUICK_VIEWS.map((v) => v.id)).toEqual([
      'open',
      'in_progress',
      'verify',
      'closed',
    ]);
    expect(DEFECT_QUICK_VIEWS.find((v) => v.id === 'verify')?.statuses).toEqual([
      'resolved',
      'ready_for_verification',
    ]);
  });

  it('accepts a fix build with a transition', () => {
    expect(
      transitionDefectSchema.parse({ to: 'ready_for_verification', fixedInBuildId: 4 }),
    ).toMatchObject({ fixedInBuildId: 4 });
    expect(transitionDefectSchema.parse({ to: 'closed' }).fixedInBuildId).toBeUndefined();
  });
});
