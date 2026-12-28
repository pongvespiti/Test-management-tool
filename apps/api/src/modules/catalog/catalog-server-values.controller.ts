import { Body, Controller, Get, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  saveServerValuesSchema,
  type CatalogServerSupportDTO,
  type CatalogServerValueDTO,
  type SaveServerValuesInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogServerValuesService } from './catalog-server-values.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** For which classes and markets a server feature is on. */
@ApiTags('Product catalog')
@Controller('catalog')
export class CatalogServerValuesController {
  constructor(private readonly values: CatalogServerValuesService) {}

  @Get('server-support')
  @CatalogPermission('read')
  list(): Promise<CatalogServerSupportDTO> {
    return this.values.list();
  }

  @Put('server-enablements')
  @CatalogPermission('editServerFeatures')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.class,
    CATALOG_ERRORS.serverFeatureNotFound,
    CATALOG_ERRORS.badAppVersion,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.modelRetired,
    CATALOG_ERRORS.classRetired,
    CATALOG_ERRORS.serverFeatureRetired,
    CATALOG_ERRORS.serverMarket,
    CATALOG_ERRORS.versionRetired,
  )
  save(
    @CurrentUser() me: AuthUser,
    @Body({ schema: saveServerValuesSchema }) body: SaveServerValuesInput,
  ): Promise<CatalogServerValueDTO[]> {
    return this.values.save(me, body);
  }
}
