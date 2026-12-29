import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Res,
  type StreamableFile,
} from '@nestjs/common';
import { ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  addRunCasesSchema,
  assignRunCasesSchema,
  CATALOG_ERRORS,
  createRunSchema,
  duplicateRunSchema,
  listProjectRunsQuerySchema,
  listRunGroupsQuerySchema,
  removeRunCasesSchema,
  rerunSchema,
  RUN_UNIT_ERRORS,
  updateRunSchema,
  type AddRunCasesInput,
  type AssignRunCasesInput,
  type CreateRunInput,
  type DuplicateRunInput,
  type ListProjectRunsQuery,
  type ListRunGroupsQuery,
  type Paged,
  type RemoveRunCasesInput,
  type RerunInput,
  type RunCaseDTO,
  type RunDTO,
  type RunFacetsDTO,
  type RunGroupsDTO,
  type RunReportDTO,
  type UpdateRunInput,
  type UserRef,
} from '@tmt/shared';
import type { Response } from 'express';
import { CATALOG_NOT_FOUND } from '../catalog/catalog.errors.js';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { XLSX_MIME, xlsxDownload } from './http-files.js';
import { ResultsService } from './results.service.js';
import { RunChangesService } from './run-changes.service.js';
import { RunHandBackService } from './run-hand-back.service.js';
import { RunReportService } from './run-report.service.js';
import { RunsService } from './runs.service.js';

const RUN_WRITE_ERRORS = [
  'RUN_NOT_FOUND',
  'PLAN_LOCKED',
  'RUN_CODE_TAKEN',
  'UNKNOWN_USER',
  'ONLY_LEAD_ASSIGNS',
];

@ApiTags('Runs')
@Controller('projects/:projectId')
export class RunsController {
  constructor(
    private readonly runs: RunsService,
    private readonly changes: RunChangesService,
    private readonly results: ResultsService,
    private readonly reports: RunReportService,
    private readonly handBacks: RunHandBackService,
  ) {}

  @Get('plans/:planId/runs')
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND')
  listForPlan(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
  ): Promise<RunDTO[]> {
    return this.runs.listForPlan(ctx.id, planId);
  }

  @Post('plans/:planId/runs')
  @ProjectPermission('writePlans')
  @ApiErrorCodes(
    'PLAN_NOT_FOUND',
    'PLAN_LOCKED',
    'RUN_CODE_TAKEN',
    'BAD_SUITE',
    'BAD_SECTION',
    'BAD_CASE',
    'BAD_CASE_SET',
    'NO_CASES',
    'UNKNOWN_USER',
    'ONLY_LEAD_ASSIGNS',
    CATALOG_NOT_FOUND.class,
    CATALOG_ERRORS.classRetired,
    RUN_UNIT_ERRORS.answerRequired,
    RUN_UNIT_ERRORS.setDiffers,
  )
  create(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('planId', ID) planId: number,
    @Body({ schema: createRunSchema }) body: CreateRunInput,
  ): Promise<RunDTO> {
    return this.runs.create(ctx, me, planId, body);
  }

  /** Runs of every plan, most recently changed first, paged; filters by text, plan status, tester, build and dates. */
  @Get('runs')
  @ProjectPermission('read')
  listForProject(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: listProjectRunsQuerySchema }) q: ListProjectRunsQuery,
  ): Promise<Paged<RunDTO>> {
    return this.runs.listForProject(ctx.id, q);
  }

  /** Value counts of the filter menus (each menu's own filter left out). */
  @Get('runs/facets')
  @ProjectPermission('read')
  facets(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: listRunGroupsQuerySchema }) q: ListRunGroupsQuery,
  ): Promise<RunFacetsDTO> {
    return this.runs.facets(ctx.id, q);
  }

  /** The same filters without paging: how many runs (and results) each Topic → Sub topic holds. */
  @Get('runs/groups')
  @ProjectPermission('read')
  groups(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: listRunGroupsQuerySchema }) q: ListRunGroupsQuery,
  ): Promise<RunGroupsDTO> {
    return this.runs.groups(ctx.id, q);
  }

  /** Who may be given a run or a case: active testers, leads and administrators. */
  @Get('runs/assignees')
  @ProjectPermission('read')
  assignees(@CurrentProject() ctx: ProjectContext): Promise<UserRef[]> {
    return this.runs.assignees(ctx.id);
  }

  @Get('runs/:runId')
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_NOT_FOUND')
  get(@CurrentProject() ctx: ProjectContext, @Param('runId', ID) runId: number): Promise<RunDTO> {
    return this.runs.get(ctx.id, runId);
  }

  @Patch('runs/:runId')
  @ProjectPermission('writePlans')
  @ApiErrorCodes(...RUN_WRITE_ERRORS)
  update(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: updateRunSchema }) body: UpdateRunInput,
  ): Promise<RunDTO> {
    return this.runs.update(ctx, me, runId, body);
  }

  @Delete('runs/:runId')
  @HttpCode(204)
  @ProjectPermission('deletePlans')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED')
  remove(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
  ): Promise<void> {
    return this.runs.remove(ctx, me, runId);
  }

  @Post('runs/:runId/duplicate')
  @ProjectPermission('writePlans')
  @ApiErrorCodes(...RUN_WRITE_ERRORS)
  duplicate(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: duplicateRunSchema }) body: DuplicateRunInput,
  ): Promise<RunDTO> {
    return this.runs.duplicate(ctx, me, runId, body);
  }

  @Get('runs/:runId/cases')
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_NOT_FOUND')
  listCases(
    @CurrentProject() ctx: ProjectContext,
    @Param('runId', ID) runId: number,
  ): Promise<RunCaseDTO[]> {
    return this.results.listRunCases(ctx.id, runId);
  }

  @Post('runs/:runId/cases')
  @HttpCode(200)
  @ProjectPermission('writePlans')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED', 'BAD_SECTION', 'BAD_CASE', 'BAD_CASE_SET')
  addCases(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: addRunCasesSchema }) body: AddRunCasesInput,
  ): Promise<{ added: number }> {
    return this.changes.addCases(ctx, me, runId, body);
  }

  @Post('runs/:runId/cases/remove')
  @HttpCode(200)
  @ProjectPermission('writePlans')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED', 'EXECUTED_RUN_CASES', 'BAD_RUN_CASE')
  removeCases(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: removeRunCasesSchema }) body: RemoveRunCasesInput,
  ): Promise<{ removed: number }> {
    return this.changes.removeCases(ctx, me, runId, body);
  }

  @Post('runs/:runId/rerun')
  @ProjectPermission('writePlans')
  @ApiErrorCodes(...RUN_WRITE_ERRORS, 'NO_CASES')
  rerun(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: rerunSchema }) body: RerunInput,
  ): Promise<RunDTO> {
    return this.changes.rerun(ctx, me, runId, body);
  }

  /** Give cases of a run to people: managers and leads. */
  @Post('runs/:runId/assign')
  @HttpCode(200)
  @ProjectPermission('assignTopics')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED', 'UNKNOWN_USER', 'BAD_RUN_CASE')
  assign(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: assignRunCasesSchema }) body: AssignRunCasesInput,
  ): Promise<{ affected: number }> {
    return this.changes.assign(ctx, me, runId, body);
  }

  /**
   * The run goes back to nobody and the case assignments of its tester are cleared; results stay.
   * A tester only for their own run. Refused for a finished run (a judgement, or nothing untested).
   */
  @Post('runs/:runId/hand-back')
  @HttpCode(200)
  @ProjectPermission('handBackRuns')
  @ApiErrorCodes(
    'RUN_NOT_FOUND',
    'PLAN_LOCKED',
    'NOT_YOUR_RUN',
    'RUN_FINISHED',
    'RUN_HAS_NO_TESTER',
  )
  handBack(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
  ): Promise<RunDTO> {
    return this.handBacks.handBack(ctx, me, runId);
  }

  @Get('runs/:runId/report')
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_NOT_FOUND')
  report(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
  ): Promise<RunReportDTO> {
    return this.reports.report(ctx, me, runId);
  }

  @Get('runs/:runId/report.xlsx')
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_NOT_FOUND')
  @ApiProduces(XLSX_MIME)
  async reportWorkbook(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { fileName, buffer } = await this.reports.workbook(ctx, me, runId);
    return xlsxDownload(res, fileName, buffer);
  }
}
