import { Body, Controller, Get, HttpCode, Param, Post, Put, Req } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  bulkResultSchema,
  setResultSchema,
  type BulkResultDTO,
  type BulkResultInput,
  type RunCaseDetailDTO,
  type SavedRunCaseDTO,
  type SetResultInput,
} from '@tmt/shared';
import type { Request } from 'express';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { ResultsService } from './results.service.js';

@ApiTags('Results')
@Controller('projects/:projectId')
export class ResultsController {
  constructor(private readonly results: ResultsService) {}

  @Post('runs/:runId/results/bulk')
  @HttpCode(200)
  @ProjectPermission('execute')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED', 'SIGNED_IN_AS_OTHER', 'CLIENT_KEY_REUSED')
  bulk(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: bulkResultSchema }) body: BulkResultInput,
  ): Promise<BulkResultDTO> {
    return this.results.bulk(ctx, me, runId, body);
  }

  @Get('run-cases/:runCaseId')
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_CASE_NOT_FOUND')
  detail(
    @CurrentProject() ctx: ProjectContext,
    @Param('runCaseId', ID) runCaseId: number,
  ): Promise<RunCaseDetailDTO> {
    return this.results.detail(ctx.id, runCaseId);
  }

  /**
   * Records a result; requests with an API token are stored with source `api`. Saved in the app
   * (not with a token), every NG step needs a note (422 STEP_NOTE_REQUIRED, `details.steps` lists
   * the 1-based step numbers). With `lastResultId`, a result recorded since is not overwritten
   * (409 RESULT_CHANGED, `details.result` is the newest one); `clientKey` makes a retry safe.
   */
  @Put('run-cases/:runCaseId/result')
  @ProjectPermission('execute')
  @ApiErrorCodes(
    'RUN_CASE_NOT_FOUND',
    'PLAN_LOCKED',
    'STEP_COUNT_MISMATCH',
    'STEP_NOTE_REQUIRED',
    'RESULT_CHANGED',
    'CLIENT_KEY_REUSED',
    'SIGNED_IN_AS_OTHER',
  )
  setResult(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runCaseId', ID) runCaseId: number,
    @Body({ schema: setResultSchema }) body: SetResultInput,
    @Req() req: Request,
  ): Promise<SavedRunCaseDTO> {
    return this.results.setResult(
      ctx,
      me,
      runCaseId,
      body,
      req.authMethod === 'token' ? 'api' : 'ui',
    );
  }
}
