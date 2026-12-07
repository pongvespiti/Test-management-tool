import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createDefectTeamSchema,
  updateDefectTeamSchema,
  type CreateDefectTeamInput,
  type DefectTeamDTO,
  type UpdateDefectTeamInput,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { DefectTeamsService } from './defect-teams.service.js';

/** Fixing teams of a project (defects can be sent to a team; the team's lead gets them). */
@ApiTags('Fixing teams')
@Controller('projects/:projectId/defect-teams')
export class DefectTeamsController {
  constructor(private readonly teams: DefectTeamsService) {}

  @Get()
  @ProjectPermission('read')
  list(@CurrentProject() ctx: ProjectContext): Promise<DefectTeamDTO[]> {
    return this.teams.list(ctx.id);
  }

  @Post()
  @ProjectPermission('manageDefectTeams')
  @ApiErrorCodes(
    'DEFECT_TEAM_NAME_TAKEN',
    'BAD_TEAM_LEAD',
    'BAD_TEAM_MEMBER',
    'TOO_MANY_TEAMS',
    'TOO_MANY_TEAM_MEMBERS',
  )
  create(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Body({ schema: createDefectTeamSchema }) body: CreateDefectTeamInput,
  ): Promise<DefectTeamDTO> {
    return this.teams.create(ctx, me, body);
  }

  @Patch(':teamId')
  @ProjectPermission('manageDefectTeams')
  @ApiErrorCodes(
    'DEFECT_TEAM_NOT_FOUND',
    'DEFECT_TEAM_NAME_TAKEN',
    'BAD_TEAM_LEAD',
    'BAD_TEAM_MEMBER',
    'TOO_MANY_TEAM_MEMBERS',
  )
  update(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('teamId', ID) teamId: number,
    @Body({ schema: updateDefectTeamSchema }) body: UpdateDefectTeamInput,
  ): Promise<DefectTeamDTO> {
    return this.teams.update(ctx, me, teamId, body);
  }

  @Delete(':teamId')
  @HttpCode(204)
  @ProjectPermission('manageDefectTeams')
  @ApiErrorCodes('DEFECT_TEAM_NOT_FOUND')
  remove(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('teamId', ID) teamId: number,
  ): Promise<void> {
    return this.teams.remove(ctx, me, teamId);
  }
}
