import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  createCatalogClassSchema,
  createCatalogModelSchema,
  updateCatalogModelSchema,
  type CatalogClassDTO,
  type CatalogModelDetailDTO,
  type CatalogModelDTO,
  type CreateCatalogClassInput,
  type CreateCatalogModelInput,
  type UpdateCatalogModelInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogClassesService } from './catalog-classes.service.js';
import { CatalogModelsService } from './catalog-models.service.js';
import { BAD_CATALOG_SIZE, CATALOG_NOT_FOUND } from './catalog.errors.js';

/** AC models with their classes; one catalog for all projects. */
@ApiTags('Product catalog')
@Controller('catalog/models')
export class CatalogModelsController {
  constructor(
    private readonly models: CatalogModelsService,
    private readonly classes: CatalogClassesService,
  ) {}

  @Get()
  @CatalogPermission('read')
  list(): Promise<CatalogModelDTO[]> {
    return this.models.list();
  }

  @Post()
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.codeTaken, CATALOG_ERRORS.sizeRetired, BAD_CATALOG_SIZE)
  create(
    @CurrentUser() me: AuthUser,
    @Body({ schema: createCatalogModelSchema }) body: CreateCatalogModelInput,
  ): Promise<CatalogModelDetailDTO> {
    return this.models.create(me, body);
  }

  @Get(':modelId')
  @CatalogPermission('read')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model)
  get(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
  ): Promise<CatalogModelDetailDTO> {
    return this.models.get(me, modelId);
  }

  @Patch(':modelId')
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model, CATALOG_ERRORS.changed, CATALOG_ERRORS.codeTaken)
  update(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
    @Body({ schema: updateCatalogModelSchema }) body: UpdateCatalogModelInput,
  ): Promise<CatalogModelDetailDTO> {
    return this.models.update(me, modelId, body);
  }

  @Delete(':modelId')
  @HttpCode(204)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model, CATALOG_ERRORS.inUse)
  remove(@CurrentUser() me: AuthUser, @Param('modelId', ID) modelId: number): Promise<void> {
    return this.models.remove(me, modelId);
  }

  @Post(':modelId/retire')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model)
  retire(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
  ): Promise<CatalogModelDetailDTO> {
    return this.models.setRetired(me, modelId, true);
  }

  @Post(':modelId/restore')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model)
  restore(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
  ): Promise<CatalogModelDetailDTO> {
    return this.models.setRetired(me, modelId, false);
  }

  @Post(':modelId/classes')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.model,
    CATALOG_ERRORS.codeTaken,
    CATALOG_ERRORS.sizeRetired,
    BAD_CATALOG_SIZE,
  )
  addClass(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
    @Body({ schema: createCatalogClassSchema }) body: CreateCatalogClassInput,
  ): Promise<CatalogClassDTO> {
    return this.classes.create(me, modelId, body);
  }
}
