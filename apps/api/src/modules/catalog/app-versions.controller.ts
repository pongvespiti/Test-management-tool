import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  createAppVersionSchema,
  updateAppVersionSchema,
  type AppVersionDTO,
  type CreateAppVersionInput,
  type UpdateAppVersionInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { AppVersionsService } from './app-versions.service.js';

/** The versions of the app, which the app support plan and the releases point at. */
@ApiTags('Product catalog')
@Controller('app-versions')
export class AppVersionsController {
  constructor(private readonly versions: AppVersionsService) {}

  @Get()
  @CatalogPermission('read')
  list(): Promise<AppVersionDTO[]> {
    return this.versions.list();
  }

  @Post()
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.versionTaken)
  create(
    @CurrentUser() me: AuthUser,
    @Body({ schema: createAppVersionSchema }) body: CreateAppVersionInput,
  ): Promise<AppVersionDTO> {
    return this.versions.create(me, body);
  }

  @Patch(':versionId')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_ERRORS.versionNotFound,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.versionRetired,
    CATALOG_ERRORS.versionTaken,
    CATALOG_ERRORS.versionSupported,
    CATALOG_ERRORS.reasonRequired,
  )
  update(
    @CurrentUser() me: AuthUser,
    @Param('versionId', ID) versionId: number,
    @Body({ schema: updateAppVersionSchema }) body: UpdateAppVersionInput,
  ): Promise<AppVersionDTO> {
    return this.versions.update(me, versionId, body);
  }

  @Delete(':versionId')
  @HttpCode(204)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.versionNotFound, CATALOG_ERRORS.inUse)
  remove(@CurrentUser() me: AuthUser, @Param('versionId', ID) versionId: number): Promise<void> {
    return this.versions.remove(me, versionId);
  }

  @Post(':versionId/retire')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.versionNotFound)
  retire(
    @CurrentUser() me: AuthUser,
    @Param('versionId', ID) versionId: number,
  ): Promise<AppVersionDTO> {
    return this.versions.setRetired(me, versionId, true);
  }

  @Post(':versionId/restore')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.versionNotFound)
  restore(
    @CurrentUser() me: AuthUser,
    @Param('versionId', ID) versionId: number,
  ): Promise<AppVersionDTO> {
    return this.versions.setRetired(me, versionId, false);
  }
}
