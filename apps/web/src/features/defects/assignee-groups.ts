import {
  ROLE_SETS,
  type DefectTeamDTO,
  type MemberDTO,
  type ProjectRole,
  type UserRef,
} from '@tmt/shared';

export interface AssigneeChoice {
  user: UserRef;
  role: ProjectRole;
  /** The person leads the chosen team. */
  teamLead: boolean;
}

export interface AssigneeGroups {
  /** People of the chosen team, the lead first. Empty without a team. */
  teamPeople: AssigneeChoice[];
  /** Everybody else who can work on defects, by name. */
  others: AssigneeChoice[];
}

/**
 * Who a defect can be assigned to: the project members who work on defects (not viewers or
 * managers), the people of the chosen team first. `keep` is the current assignee, who stays in
 * the list even when his role no longer works on defects.
 */
export function assigneeGroups(
  members: readonly MemberDTO[],
  team: Pick<DefectTeamDTO, 'lead' | 'members'> | null,
  keep: UserRef | null = null,
): AssigneeGroups {
  const workers = new Map<number, MemberDTO>(
    members
      .filter((m) => (ROLE_SETS.writeDefects as readonly ProjectRole[]).includes(m.role))
      .map((m) => [m.user.id, m]),
  );
  const keepMember =
    keep && !workers.has(keep.id) ? members.find((m) => m.user.id === keep.id) : null;
  if (keepMember) workers.set(keepMember.user.id, keepMember);

  const choice = (m: MemberDTO): AssigneeChoice => ({
    user: m.user,
    role: m.role,
    teamLead: team?.lead?.id === m.user.id,
  });
  const teamPeople: AssigneeChoice[] = [];
  const taken = new Set<number>();
  for (const person of team?.members ?? []) {
    const m = workers.get(person.id);
    if (!m) continue;
    teamPeople.push(choice(m));
    taken.add(person.id);
  }
  const others = [...workers.values()]
    .filter((m) => !taken.has(m.user.id))
    .toSorted(
      (a, b) => a.user.displayName.localeCompare(b.user.displayName) || a.user.id - b.user.id,
    )
    .map(choice);
  return { teamPeople, others };
}

/**
 * Assignee after another team was chosen: the new team's lead; with no team or a team without a
 * lead the current assignee stays.
 */
export function assigneeAfterTeam(
  team: Pick<DefectTeamDTO, 'lead'> | null,
  current: number | null,
): number | null {
  return team?.lead?.id ?? current;
}
