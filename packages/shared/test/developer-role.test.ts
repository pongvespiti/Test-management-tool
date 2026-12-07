import { describe, expect, it } from '@jest/globals';
import {
  can,
  createDefectTeamSchema,
  listDefectsQuerySchema,
  MAX_DEFECT_TEAM_MEMBERS,
  PROJECT_ROLES,
  roleAtLeast,
  updateDefectTeamSchema,
} from '../src';

describe('developer role', () => {
  it('sits between manager and tester in the role list', () => {
    expect(PROJECT_ROLES).toEqual(['viewer', 'manager', 'developer', 'tester', 'lead']);
  });

  it('works the defects and nothing that needs the tester role', () => {
    expect(can('developer', 'read')).toBe(true);
    expect(can('developer', 'writeDefects')).toBe(true);
    expect(can('developer', 'commentDefects')).toBe(true);
    for (const action of [
      'execute',
      'writePlans',
      'writeLibrary',
      'comment',
      'deleteDefects',
    ] as const) {
      expect(can('developer', action)).toBe(false);
    }
    expect(roleAtLeast('developer', 'tester')).toBe(false);
  });

  it('keeps managers out of the defect work and testers and leads in', () => {
    expect(can('manager', 'writeDefects')).toBe(false);
    expect(can('viewer', 'writeDefects')).toBe(false);
    expect(can('tester', 'writeDefects')).toBe(true);
    expect(can('lead', 'commentDefects')).toBe(true);
  });

  it('lets only a lead manage the fixing teams', () => {
    expect(can('lead', 'manageDefectTeams')).toBe(true);
    expect(can('tester', 'manageDefectTeams')).toBe(false);
    expect(can('developer', 'manageDefectTeams')).toBe(false);
  });
});

describe('fixing team schemas', () => {
  it('needs a name and defaults to no lead', () => {
    expect(createDefectTeamSchema.parse({ name: ' App ' })).toEqual({
      name: 'App',
      leadId: null,
      memberIds: [],
    });
    expect(createDefectTeamSchema.safeParse({ name: '  ' }).success).toBe(false);
  });

  it('changes only what is sent', () => {
    expect(updateDefectTeamSchema.parse({})).toEqual({});
    expect(updateDefectTeamSchema.parse({ leadId: null })).toEqual({ leadId: null });
    expect(updateDefectTeamSchema.parse({ memberIds: [] })).toEqual({ memberIds: [] });
  });

  it('takes each member once and refuses more than the limit', () => {
    expect(createDefectTeamSchema.parse({ name: 'App', memberIds: [3, 4, 3] }).memberIds).toEqual([
      3, 4,
    ]);
    const tooMany = Array.from({ length: MAX_DEFECT_TEAM_MEMBERS + 1 }, (_, i) => i + 1);
    expect(createDefectTeamSchema.safeParse({ name: 'App', memberIds: tooMany }).success).toBe(
      false,
    );
    expect(updateDefectTeamSchema.safeParse({ memberIds: [0] }).success).toBe(false);
  });
});

describe('fixing team filter', () => {
  it('reads team ids and "none" from a query string', () => {
    expect(listDefectsQuerySchema.parse({ fixingTeamId: 'none,3' }).fixingTeamId).toEqual([
      'none',
      3,
    ]);
    expect(listDefectsQuerySchema.safeParse({ fixingTeamId: 'abc' }).success).toBe(false);
    expect(listDefectsQuerySchema.parse({}).fixingTeamId).toBeUndefined();
  });
});
