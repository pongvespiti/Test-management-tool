import { Body, Controller, Delete, Get, Param, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  removeRunUnitQuerySchema,
  RUN_UNIT_ERRORS,
  saveRunUnitSchema,
  type RemoveRunUnitQuery,
  type RunUnitCheckDTO,
  type RunUnitDTO,
  type SaveRunUnitInput,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { CATALOG_NOT_FOUND } from '../catalog/catalog.errors.js';
import { RunUnitsService } from './run-units.service.js';

/** The unit that a run tested, as it was read, and the set of the catalog it stands for. */
@ApiTags('Runs')
@Controller('projects/:projectId')
export class RunUnitsController {
  constructor(private readonly units: RunUnitsService) {}

  @Get('runs/:runId/configuration')
  @ProjectPermission('read')
  @ApiErrorCodes('RUN_NOT_FOUND')
  get(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
  ): Promise<RunUnitDTO> {
    return this.units.get(ctx, me, runId);
  }

  @Put('runs/:runId/configuration')
  @ProjectPermission('execute')
  @ApiErrorCodes(
    'RUN_NOT_FOUND',
    'PLAN_LOCKED',
    CATALOG_NOT_FOUND.class,
    CATALOG_ERRORS.classRetired,
    RUN_UNIT_ERRORS.changed,
    RUN_UNIT_ERRORS.answerRequired,
    RUN_UNIT_ERRORS.setDiffers,
  )
  save(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Body({ schema: saveRunUnitSchema }) body: SaveRunUnitInput,
  ): Promise<RunUnitDTO> {
    return this.units.save(ctx, me, runId, body);
  }

  @Delete('runs/:runId/configuration')
  @ProjectPermission('execute')
  @ApiErrorCodes('RUN_NOT_FOUND', 'PLAN_LOCKED', RUN_UNIT_ERRORS.changed)
  remove(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() me: AuthUser,
    @Param('runId', ID) runId: number,
    @Query({ schema: removeRunUnitQuerySchema }) { updatedAt }: RemoveRunUnitQuery,
  ): Promise<RunUnitDTO> {
    return this.units.remove(ctx, me, runId, updatedAt);
  }

  @Get('plans/:planId/unit-check')
  @ProjectPermission('read')
  @ApiErrorCodes('PLAN_NOT_FOUND')
  check(
    @CurrentProject() ctx: ProjectContext,
    @Param('planId', ID) planId: number,
  ): Promise<RunUnitCheckDTO> {
    return this.units.check(ctx, planId);
  }
}
