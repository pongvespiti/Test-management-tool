import { describe, expect, it } from '@jest/globals';
import type { DefectTeamDTO } from '@tmt/shared';
import { member, userRef } from '../cases/test-utils';
import { assigneeAfterTeam, assigneeGroups } from './assignee-groups';

const members = [
  member(1, 'Alice Tester', 'tester'),
  member(2, 'Bob Lead', 'lead'),
  member(3, 'Cara Dev', 'developer'),
  member(4, 'Dan Dev', 'developer'),
  member(5, 'Eli Viewer', 'viewer'),
  member(6, 'Fay Manager', 'manager'),
];

const team = (overrides: Partial<DefectTeamDTO> = {}): DefectTeamDTO => ({
  id: 7,
  name: 'App',
  lead: userRef(4, 'Dan Dev'),
  members: [userRef(4, 'Dan Dev'), userRef(3, 'Cara Dev')],
  openDefects: 0,
  ...overrides,
});

const names = (list: { user: { displayName: string } }[]) => list.map((c) => c.user.displayName);

describe('assigneeGroups', () => {
  it('lists only people who work on defects, by name, when there is no team', () => {
    const { teamPeople, others } = assigneeGroups(members, null);
    expect(teamPeople).toEqual([]);
    expect(names(others)).toEqual(['Alice Tester', 'Bob Lead', 'Cara Dev', 'Dan Dev']);
  });

  it('puts the people of the team first, the lead on top, and the rest under "others"', () => {
    const { teamPeople, others } = assigneeGroups(members, team());
    expect(names(teamPeople)).toEqual(['Dan Dev', 'Cara Dev']);
    expect(teamPeople[0]!.teamLead).toBe(true);
    expect(teamPeople[1]!.teamLead).toBe(false);
    expect(names(others)).toEqual(['Alice Tester', 'Bob Lead']);
  });

  it('skips team people who no longer work on defects', () => {
    const { teamPeople } = assigneeGroups(
      members,
      team({ members: [userRef(5, 'Eli Viewer'), userRef(3, 'Cara Dev')] }),
    );
    expect(names(teamPeople)).toEqual(['Cara Dev']);
  });

  it('keeps the current assignee in the list even when his role no longer works on defects', () => {
    const { others } = assigneeGroups(members, null, userRef(6, 'Fay Manager'));
    expect(names(others)).toContain('Fay Manager');
    expect(names(assigneeGroups(members, null).others)).not.toContain('Fay Manager');
  });
});

describe('assigneeAfterTeam', () => {
  it('chooses the lead of the new team', () => {
    expect(assigneeAfterTeam(team(), 1)).toBe(4);
  });

  it('keeps the current assignee with no team or a team without a lead', () => {
    expect(assigneeAfterTeam(null, 1)).toBe(1);
    expect(assigneeAfterTeam(team({ lead: null }), 1)).toBe(1);
    expect(assigneeAfterTeam(null, null)).toBeNull();
  });
});
