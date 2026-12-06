import type { DefectTeam } from '@tmt/database';
import type { DefectTeamDTO, UserRef } from '@tmt/shared';

/** Row → DTO (`openDefects` counted by the caller). */
export function toDefectTeamDTO(
  row: DefectTeam,
  users: Map<number, UserRef>,
  openDefects: number,
): DefectTeamDTO {
  return {
    id: row.id,
    name: row.name,
    lead: row.leadId !== null ? (users.get(row.leadId) ?? null) : null,
    openDefects,
  };
}
