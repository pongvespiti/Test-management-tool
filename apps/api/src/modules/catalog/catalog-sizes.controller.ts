import { Body, Controller, Delete, Get, HttpCode, Param, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  createCatalogSizeSchema,
  type CatalogSizeDTO,
  type CreateCatalogSizeInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogSizesService } from './catalog-sizes.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** The list of sizes that classes are made of. */
@ApiTags('Product catalog')
@Controller('catalog/sizes')
export class CatalogSizesController {
  constructor(private readonly sizes: CatalogSizesService) {}

  @Get()
  @CatalogPermission('read')
  list(): Promise<CatalogSizeDTO[]> {
    return this.sizes.list();
  }

  @Post()
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.sizeTaken)
  create(
    @CurrentUser() me: AuthUser,
    @Body({ schema: createCatalogSizeSchema }) body: CreateCatalogSizeInput,
  ): Promise<CatalogSizeDTO> {
    return this.sizes.create(me, body);
  }

  @Delete(':sizeId')
  @HttpCode(204)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.size, CATALOG_ERRORS.inUse)
  remove(@CurrentUser() me: AuthUser, @Param('sizeId', ID) sizeId: number): Promise<void> {
    return this.sizes.remove(me, sizeId);
  }

  @Post(':sizeId/retire')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.size)
  retire(
    @CurrentUser() me: AuthUser,
    @Param('sizeId', ID) sizeId: number,
  ): Promise<CatalogSizeDTO> {
    return this.sizes.setRetired(me, sizeId, true);
  }

  @Post(':sizeId/restore')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.size)
  restore(
    @CurrentUser() me: AuthUser,
    @Param('sizeId', ID) sizeId: number,
  ): Promise<CatalogSizeDTO> {
    return this.sizes.setRetired(me, sizeId, false);
  }
}
