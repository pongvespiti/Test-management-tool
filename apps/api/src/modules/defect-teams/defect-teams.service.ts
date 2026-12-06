import { Injectable } from '@nestjs/common';
import { OPEN_DEFECT_STATUSES, MAX_DEFECT_TEAMS } from '@tmt/shared';
import type { CreateDefectTeamInput, DefectTeamDTO, UpdateDefectTeamInput } from '@tmt/shared';
import { conflict, unprocessable } from '../../common/errors/app.exception.js';
import { isUniqueViolation } from '../../common/errors/prisma-errors.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { loadUserRefs } from '../../common/users/user-refs.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { toDefectTeamDTO } from './defect-teams.mapper.js';
import { assertTeamLead, getTeamInProject } from './defect-teams.queries.js';

const nameTaken = (name: string) =>
  conflict('DEFECT_TEAM_NAME_TAKEN', `A fixing team named “${name}” already exists`);

/** Open defects per team, for the teams of one project. */
async function openCounts(db: Db, projectId: number): Promise<Map<number, number>> {
  const groups = await db.defect.groupBy({
    by: ['fixingTeamId'],
    where: { projectId, fixingTeamId: { not: null }, status: { in: [...OPEN_DEFECT_STATUSES] } },
    _count: { _all: true },
  });
  return new Map(groups.map((g) => [g.fixingTeamId as number, g._count._all]));
}

/** Teams that fix defects (App, Firmware …): a lead each, set by the project lead. */
@Injectable()
export class DefectTeamsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async list(projectId: number): Promise<DefectTeamDTO[]> {
    const db = this.prisma.db;
    const rows = await db.defectTeam.findMany({
      where: { projectId },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
    });
    const users = await loadUserRefs(
      db,
      rows.map((r) => r.leadId),
    );
    const counts = await openCounts(db, projectId);
    return rows.map((r) => toDefectTeamDTO(r, users, counts.get(r.id) ?? 0));
  }

  async create(
    ctx: ProjectContext,
    me: AuthUser,
    body: CreateDefectTeamInput,
  ): Promise<DefectTeamDTO> {
    const db = this.prisma.db;
    if ((await db.defectTeam.count({ where: { projectId: ctx.id } })) >= MAX_DEFECT_TEAMS) {
      throw unprocessable('TOO_MANY_TEAMS', `A project may have at most ${MAX_DEFECT_TEAMS} teams`);
    }
    await assertTeamLead(db, ctx.id, body.leadId);
    try {
      const row = await db.$transaction(async (tx) => {
        const team = await tx.defectTeam.create({
          data: { projectId: ctx.id, name: body.name, leadId: body.leadId },
        });
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'defect_team',
          entityId: team.id,
          action: 'created',
          summary: `Added fixing team ${team.name}`,
        });
        return team;
      });
      return this.one(row.id, ctx.id);
    } catch (e) {
      if (isUniqueViolation(e)) throw nameTaken(body.name);
      throw e;
    }
  }

  async update(
    ctx: ProjectContext,
    me: AuthUser,
    teamId: number,
    body: UpdateDefectTeamInput,
  ): Promise<DefectTeamDTO> {
    const db = this.prisma.db;
    const team = await getTeamInProject(db, ctx.id, teamId);
    await assertTeamLead(db, ctx.id, body.leadId);
    try {
      await db.$transaction(async (tx) => {
        await tx.defectTeam.update({ where: { id: team.id }, data: body });
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'defect_team',
          entityId: team.id,
          action: 'updated',
          summary: `Changed fixing team ${body.name ?? team.name}`,
        });
      });
    } catch (e) {
      if (isUniqueViolation(e)) throw nameTaken(body.name ?? team.name);
      throw e;
    }
    return this.one(team.id, ctx.id);
  }

  /** Defects sent to the team keep everything but the team (it becomes empty). */
  async remove(ctx: ProjectContext, me: AuthUser, teamId: number): Promise<void> {
    const db = this.prisma.db;
    const team = await getTeamInProject(db, ctx.id, teamId);
    await db.$transaction(async (tx) => {
      await tx.defectTeam.delete({ where: { id: team.id } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'defect_team',
        entityId: team.id,
        action: 'deleted',
        summary: `Removed fixing team ${team.name}`,
      });
    });
  }

  private async one(teamId: number, projectId: number): Promise<DefectTeamDTO> {
    const all = await this.list(projectId);
    return all.find((t) => t.id === teamId) as DefectTeamDTO;
  }
}
