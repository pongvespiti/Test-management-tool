import { Body, Controller, Get, HttpCode, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  teamAssignRunsSchema,
  teamFiltersSchema,
  teamLoadQuerySchema,
  teamRunsQuerySchema,
  type TeamAssignRunsDTO,
  type TeamAssignRunsInput,
  type TeamFilters,
  type TeamLoadDTO,
  type TeamLoadQuery,
  type TeamRunsDTO,
  type TeamRunsQuery,
  type TeamSelectionDTO,
  type TeamTopicsDTO,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { TeamAssignService } from './team-assign.service.js';
import { TeamService } from './team.service.js';

@ApiTags('Runs')
@Controller('projects/:projectId/team')
export class TeamController {
  constructor(
    private readonly team: TeamService,
    private readonly assignments: TeamAssignService,
  ) {}

  /** Topics and sub topics with their numbers, the view counts and the releases. */
  @Get('topics')
  @ProjectPermission('viewTeam')
  @ApiErrorCodes('BAD_RELEASE')
  topics(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: teamFiltersSchema }) q: TeamFilters,
  ): Promise<TeamTopicsDTO> {
    return this.team.topics(ctx, q);
  }

  /** The matching runs, one page. */
  @Get('runs')
  @ProjectPermission('viewTeam')
  @ApiErrorCodes('BAD_RELEASE', 'BAD_PAGE_SIZE')
  runs(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: teamRunsQuerySchema }) q: TeamRunsQuery,
  ): Promise<TeamRunsDTO> {
    return this.team.runs(ctx, q);
  }

  /** Load per person, also of people without work, and the total. */
  @Get('load')
  @ProjectPermission('viewTeam')
  @ApiErrorCodes('BAD_RELEASE')
  load(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: teamLoadQuerySchema }) q: TeamLoadQuery,
  ): Promise<TeamLoadDTO> {
    return this.team.loadPerPerson(ctx, q);
  }

  /** Every matching run that can be handed out, for ticking a whole group. */
  @Get('selection')
  @ProjectPermission('viewTeam')
  @ApiErrorCodes('BAD_RELEASE')
  selection(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: teamFiltersSchema }) q: TeamFilters,
  ): Promise<TeamSelectionDTO> {
    return this.team.selection(ctx, q);
  }

  /** Hands several runs out, or back to nobody; the answer says what happened to each. */
  @Post('assign-runs')
  @HttpCode(200)
  @ProjectPermission('assignTopics')
  @ApiErrorCodes('UNKNOWN_USER', 'TOO_MANY_RUNS', 'DUPLICATE_RUN')
  assignRuns(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() user: AuthUser,
    @Body({ schema: teamAssignRunsSchema }) body: TeamAssignRunsInput,
  ): Promise<TeamAssignRunsDTO> {
    return this.assignments.assignRuns(ctx, user, body);
  }
}
