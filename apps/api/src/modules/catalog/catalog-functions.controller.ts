import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  catalogMergePreviewQuerySchema,
  createCatalogFunctionSchema,
  mergeCatalogFunctionSchema,
  updateCatalogFunctionSchema,
  type CatalogFunctionDTO,
  type CatalogMergePreviewDTO,
  type CatalogMergePreviewQuery,
  type CreateCatalogFunctionInput,
  type MergeCatalogFunctionInput,
  type UpdateCatalogFunctionInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogFunctionMergeService } from './catalog-function-merge.service.js';
import { CatalogFunctionsService } from './catalog-functions.service.js';
import { BAD_CATALOG_FUNCTION, CATALOG_NOT_FOUND } from './catalog.errors.js';

/** The unit functions that models are specified against. */
@ApiTags('Product catalog')
@Controller('catalog/functions')
export class CatalogFunctionsController {
  constructor(
    private readonly functions: CatalogFunctionsService,
    private readonly merges: CatalogFunctionMergeService,
  ) {}

  @Get()
  @CatalogPermission('read')
  list(): Promise<CatalogFunctionDTO[]> {
    return this.functions.list();
  }

  @Post()
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_ERRORS.functionNameTaken)
  create(
    @CurrentUser() me: AuthUser,
    @Body({ schema: createCatalogFunctionSchema }) body: CreateCatalogFunctionInput,
  ): Promise<CatalogFunctionDTO> {
    return this.functions.create(me, body);
  }

  @Patch(':functionId')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.function,
    CATALOG_ERRORS.changed,
    CATALOG_ERRORS.functionNameTaken,
  )
  update(
    @CurrentUser() me: AuthUser,
    @Param('functionId', ID) functionId: number,
    @Body({ schema: updateCatalogFunctionSchema }) body: UpdateCatalogFunctionInput,
  ): Promise<CatalogFunctionDTO> {
    return this.functions.update(me, functionId, body);
  }

  @Delete(':functionId')
  @HttpCode(204)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.function, CATALOG_ERRORS.inUse)
  remove(@CurrentUser() me: AuthUser, @Param('functionId', ID) functionId: number): Promise<void> {
    return this.functions.remove(me, functionId);
  }

  @Post(':functionId/retire')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.function)
  retire(
    @CurrentUser() me: AuthUser,
    @Param('functionId', ID) functionId: number,
  ): Promise<CatalogFunctionDTO> {
    return this.functions.setRetired(me, functionId, true);
  }

  @Post(':functionId/restore')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(CATALOG_NOT_FOUND.function)
  restore(
    @CurrentUser() me: AuthUser,
    @Param('functionId', ID) functionId: number,
  ): Promise<CatalogFunctionDTO> {
    return this.functions.setRetired(me, functionId, false);
  }

  @Get(':functionId/merge-preview')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.function,
    BAD_CATALOG_FUNCTION,
    CATALOG_ERRORS.functionRetired,
    CATALOG_ERRORS.mergeSelf,
  )
  mergePreview(
    @Param('functionId', ID) functionId: number,
    @Query({ schema: catalogMergePreviewQuerySchema }) { from }: CatalogMergePreviewQuery,
  ): Promise<CatalogMergePreviewDTO> {
    return this.merges.preview(functionId, from);
  }

  @Post(':functionId/merge')
  @HttpCode(200)
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.function,
    BAD_CATALOG_FUNCTION,
    CATALOG_ERRORS.functionRetired,
    CATALOG_ERRORS.mergeSelf,
    CATALOG_ERRORS.mergeChoices,
  )
  merge(
    @CurrentUser() me: AuthUser,
    @Param('functionId', ID) functionId: number,
    @Body({ schema: mergeCatalogFunctionSchema }) body: MergeCatalogFunctionInput,
  ): Promise<CatalogFunctionDTO> {
    return this.merges.merge(me, functionId, body);
  }
}
