import { describe, expect, it } from '@jest/globals';
import {
  can,
  createDefectTeamSchema,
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
    expect(createDefectTeamSchema.parse({ name: ' App ' })).toEqual({ name: 'App', leadId: null });
    expect(createDefectTeamSchema.safeParse({ name: '  ' }).success).toBe(false);
  });

  it('changes only what is sent', () => {
    expect(updateDefectTeamSchema.parse({})).toEqual({});
    expect(updateDefectTeamSchema.parse({ leadId: null })).toEqual({ leadId: null });
  });
});
