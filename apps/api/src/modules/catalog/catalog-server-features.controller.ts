import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  createServerFeatureSchema,
  retireServerFeatureSchema,
  updateServerFeatureSchema,
  type CatalogServerFeatureDTO,
  type CreateServerFeatureInput,
  type RetireServerFeatureInput,
  type UpdateServerFeatureInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogServerFeaturesService } from './catalog-server-features.service.js';

/** The list of features that the server switches on; the server team keeps it itself. */
@ApiTags('Product catalog')
@Controller('catalog/server-features')
export class CatalogServerFeaturesController {
  constructor(private readonly features: CatalogServerFeaturesService) {}

  @Get()
  @CatalogPermission('read')
  list(): Promise<CatalogServerFeatureDTO[]> {
    return this.features.list();
  }

  @Post()
  @CatalogPermission('editServerFeatures')
  @ApiErrorCodes(CATALOG_ERRORS.serverFeatureTaken)
  create(
    @CurrentUser() me: AuthUser,
    @Body({ schema: createServerFeatureSchema }) body: CreateServerFeatureInput,
  ): Promise<CatalogServerFeatureDTO> {
    return this.features.create(me, body);
  }

  @Patch(':featureId')
  @CatalogPermission('editServerFeatures')
  @ApiErrorCodes(
    CATALOG_ERRORS.serverFeatureNotFound,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.serverFeatureRetired,
    CATALOG_ERRORS.serverFeatureTaken,
  )
  update(
    @CurrentUser() me: AuthUser,
    @Param('featureId', ID) featureId: number,
    @Body({ schema: updateServerFeatureSchema }) body: UpdateServerFeatureInput,
  ): Promise<CatalogServerFeatureDTO> {
    return this.features.update(me, featureId, body);
  }

  @Delete(':featureId')
  @HttpCode(204)
  @CatalogPermission('editServerFeatures')
  @ApiErrorCodes(CATALOG_ERRORS.serverFeatureNotFound, CATALOG_ERRORS.inUse)
  remove(@CurrentUser() me: AuthUser, @Param('featureId', ID) featureId: number): Promise<void> {
    return this.features.remove(me, featureId);
  }

  @Post(':featureId/retire')
  @HttpCode(200)
  @CatalogPermission('editServerFeatures')
  @ApiErrorCodes(CATALOG_ERRORS.serverFeatureNotFound)
  retire(
    @CurrentUser() me: AuthUser,
    @Param('featureId', ID) featureId: number,
    @Body({ schema: retireServerFeatureSchema }) { reason }: RetireServerFeatureInput,
  ): Promise<CatalogServerFeatureDTO> {
    return this.features.setRetired(me, featureId, true, reason);
  }

  @Post(':featureId/restore')
  @HttpCode(200)
  @CatalogPermission('editServerFeatures')
  @ApiErrorCodes(CATALOG_ERRORS.serverFeatureNotFound)
  restore(
    @CurrentUser() me: AuthUser,
    @Param('featureId', ID) featureId: number,
  ): Promise<CatalogServerFeatureDTO> {
    return this.features.setRetired(me, featureId, false);
  }
}
