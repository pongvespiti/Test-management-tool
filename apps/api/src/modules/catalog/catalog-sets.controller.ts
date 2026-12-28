import { Body, Controller, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  correctCatalogSetSchema,
  recordCatalogSetSchema,
  type CatalogClassDTO,
  type CatalogSetDetailDTO,
  type CorrectCatalogSetInput,
  type RecordCatalogSetInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogSetsService } from './catalog-sets.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** The SW/EEPROM IDs of the classes; four IDs together are one set, which classes share. */
@ApiTags('Product catalog')
@Controller('catalog')
export class CatalogSetsController {
  constructor(private readonly sets: CatalogSetsService) {}

  @Post('classes/:classId/configurations')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.class,
    CATALOG_ERRORS.classRetired,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.startRequired,
    CATALOG_ERRORS.sameSet,
    CATALOG_ERRORS.periodOverlap,
    CATALOG_ERRORS.setLabel,
  )
  record(
    @CurrentUser() me: AuthUser,
    @Param('classId', ID) classId: number,
    @Body({ schema: recordCatalogSetSchema }) body: RecordCatalogSetInput,
  ): Promise<CatalogClassDTO> {
    return this.sets.record(me, classId, body);
  }

  @Get('configurations/:configurationId')
  @CatalogPermission('read')
  @ApiErrorCodes(CATALOG_NOT_FOUND.set)
  get(
    @CurrentUser() me: AuthUser,
    @Param('configurationId', ID) configurationId: number,
  ): Promise<CatalogSetDetailDTO> {
    return this.sets.get(me, configurationId);
  }

  @Post('configurations/:configurationId/correct')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.set,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.nothingToCorrect,
    CATALOG_ERRORS.periodOverlap,
    CATALOG_ERRORS.setLabel,
  )
  correct(
    @CurrentUser() me: AuthUser,
    @Param('configurationId', ID) configurationId: number,
    @Body({ schema: correctCatalogSetSchema }) body: CorrectCatalogSetInput,
  ): Promise<CatalogSetDetailDTO> {
    return this.sets.correct(me, configurationId, body);
  }
}
