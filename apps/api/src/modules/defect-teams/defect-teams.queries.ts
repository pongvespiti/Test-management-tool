import type { DefectTeam } from '@tmt/database';
import { ROLE_SETS } from '@tmt/shared';
import { notFound, unprocessable } from '../../common/errors/app.exception.js';
import type { Db } from '../../prisma/prisma.service.js';

/** A fixing team of the project (404 DEFECT_TEAM_NOT_FOUND otherwise). */
export async function getTeamInProject(
  db: Db,
  projectId: number,
  teamId: number,
): Promise<DefectTeam> {
  const team = await db.defectTeam.findFirst({ where: { id: teamId, projectId } });
  if (!team) throw notFound('Fixing team', 'DEFECT_TEAM_NOT_FOUND');
  return team;
}

/**
 * The team a defect is sent to: `undefined`/`null` = none; a team of another project is
 * 422 BAD_TEAM (the request is wrong, not a missing page).
 */
export async function assertTeamInProject(
  db: Db,
  projectId: number,
  teamId: number | null | undefined,
): Promise<DefectTeam | null> {
  if (teamId === null || teamId === undefined) return null;
  const team = await db.defectTeam.findFirst({ where: { id: teamId, projectId } });
  if (!team) throw unprocessable('BAD_TEAM', 'The fixing team does not belong to this project');
  return team;
}

/** A team lead must be an active member who may work on defects (422 BAD_TEAM_LEAD). */
export async function assertTeamLead(
  db: Db,
  projectId: number,
  leadId: number | null | undefined,
): Promise<void> {
  if (leadId === null || leadId === undefined) return;
  const found = await db.projectMember.count({
    where: {
      projectId,
      userId: leadId,
      role: { in: [...ROLE_SETS.writeDefects] },
      user: { isActive: true },
    },
  });
  if (!found) {
    throw unprocessable(
      'BAD_TEAM_LEAD',
      'The team lead must be an active member of this project who can work on defects',
    );
  }
}

/**
 * The people of a team must be active members of the project who may work on defects
 * (422 BAD_TEAM_MEMBER); the ids are unique.
 */
export async function assertTeamMembers(
  db: Db,
  projectId: number,
  userIds: readonly number[],
): Promise<void> {
  if (!userIds.length) return;
  const found = await db.projectMember.count({
    where: {
      projectId,
      userId: { in: [...userIds] },
      role: { in: [...ROLE_SETS.writeDefects] },
      user: { isActive: true },
    },
  });
  if (found !== userIds.length) {
    throw unprocessable(
      'BAD_TEAM_MEMBER',
      'Every team member must be an active member of this project who can work on defects',
    );
  }
}

/**
 * The members a team is saved with: the wanted people (or the current ones when none are named)
 * and the lead, each once.
 */
export function membersWithLead(
  wanted: readonly number[],
  leadId: number | null | undefined,
): number[] {
  return [...new Set([...(leadId ? [leadId] : []), ...wanted])];
}
