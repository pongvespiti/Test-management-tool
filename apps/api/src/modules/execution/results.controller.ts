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
  undoResultsSchema,
  type UndoResultsDTO,
  type UndoResultsInput,
} from '@tmt/shared';
import type { Request } from 'express';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { ResultUndoService } from './result-undo.service.js';
import { ResultsService } from './results.service.js';

@ApiTags('Results')
@Controller('projects/:projectId')
export class ResultsController {
  constructor(
    private readonly results: ResultsService,
    private readonly undos: ResultUndoService,
  ) {}

  @Post('runs/:runId/results/bulk')
  @HttpCode(200)
  @ProjectPermission('execute')
  @ApiErrorCodes(
    'RUN_NOT_FOUND',
    'PLAN_LOCKED',
    'SIGNED_IN_AS_OTHER',
    'CLIENT_KEY_REUSED',
    'NG_NEEDS_TEXT',
  )
  bulk(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: bulkResultSchema }) body: BulkResultInput,
    @Req() req: Request,
  ): Promise<BulkResultDTO> {
    return this.results.bulk(ctx, me, runId, body, sourceOf(req));
  }

  /**
   * Takes own results back: each one that is still the newest of its case. The history row stays,
   * marked, and the case shows what it had before. No age limit.
   */
  @Post('runs/:runId/results/undo')
  @HttpCode(200)
  @ProjectPermission('execute')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED', 'SIGNED_IN_AS_OTHER')
  undo(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: undoResultsSchema }) body: UndoResultsInput,
  ): Promise<UndoResultsDTO> {
    return this.undos.undo(ctx, me, runId, body);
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
   * (409 RESULT_CHANGED, `details.result` is the newest one); `clientKey` makes a retry safe. An
   * NG result saved in the app needs an actual result or an NG step with a note (NG_NEEDS_TEXT).
   */
  @Put('run-cases/:runCaseId/result')
  @ProjectPermission('execute')
  @ApiErrorCodes(
    'RUN_CASE_NOT_FOUND',
    'PLAN_LOCKED',
    'STEP_COUNT_MISMATCH',
    'STEP_NOTE_REQUIRED',
    'NG_NEEDS_TEXT',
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
    return this.results.setResult(ctx, me, runCaseId, body, sourceOf(req));
  }
}

/** Requests with an API token are automation: some rules for people do not apply to them. */
const sourceOf = (req: Request) => (req.authMethod === 'token' ? 'api' : 'ui');
