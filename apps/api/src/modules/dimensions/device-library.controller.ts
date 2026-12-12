import { Body, Controller, Get, HttpCode, Post, Put, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  deviceLibrarySchema,
  mapUnlistedSchema,
  renameEnvSchema,
  renamePreviewQuerySchema,
  type DeviceLibraryDTO,
  type DeviceLibraryInput,
  type MapUnlistedInput,
  type RenameEnvInput,
  type RenamePreviewDTO,
  type RenamePreviewQuery,
  type RenameLibraryResultDTO,
  type UnlistedValuesDTO,
  type UpdatedRunsDTO,
} from '@tmt/shared';
import { ApiErrorCodes, ProjectPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentProject, CurrentUser } from '../../common/decorators/request.decorators.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { DimensionsService } from './dimensions.service.js';

@ApiTags('Runs')
@Controller('projects/:projectId/device-library')
export class DeviceLibraryController {
  constructor(private readonly library: DimensionsService) {}

  /** The device library: typed items in a tree (Type → Unit model → SW ID …). */
  @Get()
  @ProjectPermission('read')
  get(@CurrentProject() ctx: ProjectContext): Promise<DeviceLibraryDTO> {
    return this.library.get(ctx.id);
  }

  /** Replaces the library (types and items). */
  @Put()
  @ProjectPermission('manageDimensions')
  replace(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() user: AuthUser,
    @Body({ schema: deviceLibrarySchema }) body: DeviceLibraryInput,
  ): Promise<DeviceLibraryDTO> {
    return this.library.replace(ctx, user, body);
  }

  /** Values used in runs that are not in the library. */
  @Get('unlisted')
  @ProjectPermission('read')
  unlisted(@CurrentProject() ctx: ProjectContext): Promise<UnlistedValuesDTO> {
    return this.library.unlisted(ctx.id);
  }

  /** Changes a value typed in runs into a listed one. */
  @Post('map')
  @HttpCode(200)
  @ProjectPermission('manageDimensions')
  map(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() user: AuthUser,
    @Body({ schema: mapUnlistedSchema }) body: MapUnlistedInput,
  ): Promise<UpdatedRunsDTO> {
    return this.library.map(ctx, user, body);
  }

  /** Respells the environment of every run to the library. */
  @Post('normalize-runs')
  @HttpCode(200)
  @ProjectPermission('manageDimensions')
  normalizeRuns(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() user: AuthUser,
  ): Promise<UpdatedRunsDTO> {
    return this.library.normalizeRuns(ctx, user);
  }

  /** How many runs a rename of this type or value would change (shown before renaming). */
  @Get('rename-preview')
  @ProjectPermission('manageDimensions')
  renamePreview(
    @CurrentProject() ctx: ProjectContext,
    @Query({ schema: renamePreviewQuerySchema }) q: RenamePreviewQuery,
  ): Promise<RenamePreviewDTO> {
    return this.library.renamePreview(ctx.id, q);
  }

  /** Renames a type or a value in the library, runs, suite templates and saved views. */
  @Post('rename')
  @HttpCode(200)
  @ProjectPermission('manageDimensions')
  @ApiErrorCodes('ENV_LIST_NOT_FOUND', 'ENV_VALUE_NOT_FOUND', 'ENV_NAME_TAKEN', 'ENV_SAME_NAME')
  rename(
    @CurrentProject() ctx: ProjectContext,
    @CurrentUser() user: AuthUser,
    @Body({ schema: renameEnvSchema }) body: RenameEnvInput,
  ): Promise<RenameLibraryResultDTO> {
    return this.library.rename(ctx, user, body);
  }
}
