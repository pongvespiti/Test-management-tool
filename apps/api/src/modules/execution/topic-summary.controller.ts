import { Body, Controller, Get, Param, Put, Query, Res, StreamableFile } from '@nestjs/common';
import { ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  topicNotesSchema,
  topicSummaryQuerySchema,
  type TopicNotesDTO,
  type TopicNotesInput,
  type TopicSummaryDTO,
  type TopicSummaryQuery,
} from '@tmt/shared';
import type { Response } from 'express';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { XLSX_MIME, xlsxDownload } from './http-files.js';
import { TopicSummaryService } from './topic-summary.service.js';

/** Summary report of one topic of a plan (all its test runs), its Excel file and its texts. */
@ApiTags('Plans')
@Controller('projects/:projectId/plans/:planId')
export class TopicSummaryController {
  constructor(private readonly summaries: TopicSummaryService) {}

  @Get('topic-summary')
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND')
  report(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
    @Query({ schema: topicSummaryQuerySchema }) q: TopicSummaryQuery,
  ): Promise<TopicSummaryDTO> {
    return this.summaries.report(ctx, planId, q);
  }

  @Get('topic-summary.xlsx')
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND')
  @ApiProduces(XLSX_MIME)
  async workbook(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
    @Query({ schema: topicSummaryQuerySchema }) q: TopicSummaryQuery,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { fileName, buffer } = await this.summaries.workbook(ctx, planId, q);
    return xlsxDownload(res, fileName, buffer);
  }

  @Put('topic-summary/notes')
  @ProjectPermission('editReports')
  @ApiErrorCodes('PLAN_NOT_FOUND', 'TOPIC_NOT_FOUND', 'PLAN_LOCKED')
  saveNotes(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: topicNotesSchema }) body: TopicNotesInput,
  ): Promise<TopicNotesDTO> {
    return this.summaries.saveNotes(ctx, me, planId, body);
  }
}
