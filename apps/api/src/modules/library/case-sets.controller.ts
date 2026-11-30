import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  caseSetCasesSchema,
  createCaseSetSchema,
  listCaseSetsQuerySchema,
  updateCaseSetSchema,
  type CaseSetCasesInput,
  type CaseSetDetailDTO,
  type CaseSetDTO,
  type CreateCaseSetInput,
  type ListCaseSetsQuery,
  type UpdateCaseSetInput,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { CaseSetsService } from './case-sets.service.js';

/** Reusable case sets: named selections of cases of one suite. */
@ApiTags('Case sets')
@Controller('projects/:projectId/case-sets')
export class CaseSetsController {
  constructor(private readonly sets: CaseSetsService) {}

  @Get()
  @ProjectPermission('read')
  list(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: listCaseSetsQuerySchema }) q: ListCaseSetsQuery,
  ): Promise<CaseSetDTO[]> {
    return this.sets.list(ctx.id, q);
  }

  @Post()
  @ProjectPermission('writeLibrary')
  @ApiErrorCodes('SUITE_NOT_FOUND', 'BAD_CASE', 'CASE_SET_NAME_TAKEN')
  create(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Body({ schema: createCaseSetSchema }) body: CreateCaseSetInput,
  ): Promise<CaseSetDTO> {
    return this.sets.create(ctx, me, body);
  }

  @Get(':caseSetId')
  @ProjectPermission('read')
  @ApiErrorCodes('CASE_SET_NOT_FOUND')
  get(
    @CurrentProject() ctx: ProjectContext,
    @Param('caseSetId', ID) id: number,
  ): Promise<CaseSetDetailDTO> {
    return this.sets.get(ctx.id, id);
  }

  @Patch(':caseSetId')
  @ProjectPermission('writeLibrary')
  @ApiErrorCodes('CASE_SET_NOT_FOUND', 'CASE_SET_NAME_TAKEN')
  update(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('caseSetId', ID) id: number,
    @Body({ schema: updateCaseSetSchema }) body: UpdateCaseSetInput,
  ): Promise<CaseSetDTO> {
    return this.sets.update(ctx, me, id, body);
  }

  @Post(':caseSetId/cases')
  @HttpCode(200)
  @ProjectPermission('writeLibrary')
  @ApiErrorCodes('CASE_SET_NOT_FOUND', 'BAD_CASE')
  addCases(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('caseSetId', ID) id: number,
    @Body({ schema: caseSetCasesSchema }) body: CaseSetCasesInput,
  ): Promise<CaseSetDTO> {
    return this.sets.addCases(ctx, me, id, body);
  }

  @Post(':caseSetId/cases/remove')
  @HttpCode(200)
  @ProjectPermission('writeLibrary')
  @ApiErrorCodes('CASE_SET_NOT_FOUND')
  removeCases(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('caseSetId', ID) id: number,
    @Body({ schema: caseSetCasesSchema }) body: CaseSetCasesInput,
  ): Promise<CaseSetDTO> {
    return this.sets.removeCases(ctx, me, id, body);
  }

  @Delete(':caseSetId')
  @HttpCode(204)
  @ProjectPermission('writeLibrary')
  @ApiErrorCodes('CASE_SET_NOT_FOUND')
  remove(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('caseSetId', ID) id: number,
  ): Promise<void> {
    return this.sets.remove(ctx, me, id);
  }
}
