import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { createTimeEntrySchema, type CreateTimeEntryInput, type TimeEntryDTO } from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { TimeEntriesService } from './time-entries.service.js';

@ApiTags('Time entries')
@Controller('projects/:projectId/runs/:runId/time-entries')
export class TimeEntriesController {
  constructor(private readonly entries: TimeEntriesService) {}

  @Get()
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_NOT_FOUND')
  list(
    @CurrentProject() ctx: ProjectContext,
    @Param('runId', ID) runId: number,
  ): Promise<TimeEntryDTO[]> {
    return this.entries.list(ctx.id, runId);
  }

  @Post()
  @ProjectPermission('execute')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED')
  create(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: createTimeEntrySchema }) body: CreateTimeEntryInput,
  ): Promise<TimeEntryDTO> {
    return this.entries.create(ctx, me, runId, body);
  }

  @Delete(':entryId')
  @HttpCode(204)
  @ProjectPermission('execute')
  @ApiErrorCodes('RUN_NOT_FOUND', 'TIME_ENTRY_NOT_FOUND', 'NOT_ENTRY_AUTHOR', 'PLAN_LOCKED')
  async remove(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Param('entryId', ID) entryId: number,
  ): Promise<void> {
    await this.entries.remove(ctx, me, runId, entryId);
  }
}
