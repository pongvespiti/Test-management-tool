import type { DefectTeam } from '@tmt/database';
import type { DefectTeamDTO, UserRef } from '@tmt/shared';

/** The lead first, then the others by name (a lead is a member, so it is never listed twice). */
export function orderedMembers(
  memberIds: readonly number[],
  leadId: number | null,
  users: Map<number, UserRef>,
): UserRef[] {
  const people = memberIds.flatMap((id) => users.get(id) ?? []);
  return people.toSorted(
    (a, b) =>
      Number(b.id === leadId) - Number(a.id === leadId) ||
      a.displayName.localeCompare(b.displayName) ||
      a.id - b.id,
  );
}

/** Row → DTO (`openDefects` counted by the caller). */
export function toDefectTeamDTO(
  row: DefectTeam & { members: { userId: number }[] },
  users: Map<number, UserRef>,
  openDefects: number,
): DefectTeamDTO {
  return {
    id: row.id,
    name: row.name,
    lead: row.leadId !== null ? (users.get(row.leadId) ?? null) : null,
    members: orderedMembers(
      row.members.map((m) => m.userId),
      row.leadId,
      users,
    ),
    openDefects,
  };
}
