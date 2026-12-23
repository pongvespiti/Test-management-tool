import { Body, Controller, HttpCode, Param, Post, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  finaliseCatalogSetSchema,
  reopenCatalogSetSchema,
  updateCatalogChangePointsSchema,
  type CatalogSetDetailDTO,
  type FinaliseCatalogSetInput,
  type ReopenCatalogSetInput,
  type UpdateCatalogChangePointsInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogSetReviewsService } from './catalog-set-reviews.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** Changing a set from Develop to Final, its change points, and the way back. */
@ApiTags('Product catalog')
@Controller('catalog/configurations/:configurationId')
export class CatalogSetReviewsController {
  constructor(private readonly reviews: CatalogSetReviewsService) {}

  @Post('finalise')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.set,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.notDevelop,
    CATALOG_ERRORS.functionRetired,
  )
  finalise(
    @CurrentUser() me: AuthUser,
    @Param('configurationId', ID) configurationId: number,
    @Body({ schema: finaliseCatalogSetSchema }) body: FinaliseCatalogSetInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.reviews.finalise(me, configurationId, body);
  }

  @Put('change-points')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.set,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.notReviewed,
    CATALOG_ERRORS.functionRetired,
  )
  updatePoints(
    @CurrentUser() me: AuthUser,
    @Param('configurationId', ID) configurationId: number,
    @Body({ schema: updateCatalogChangePointsSchema }) body: UpdateCatalogChangePointsInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.reviews.updatePoints(me, configurationId, body);
  }

  @Post('back-to-develop')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.set, CATALOG_ERRORS.changed, CATALOG_ERRORS.notFinal)
  reopen(
    @CurrentUser() me: AuthUser,
    @Param('configurationId', ID) configurationId: number,
    @Body({ schema: reopenCatalogSetSchema }) body: ReopenCatalogSetInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.reviews.reopen(me, configurationId, body);
  }
}
