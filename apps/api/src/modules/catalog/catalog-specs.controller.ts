import { Body, Controller, Get, Param, Put } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  CATALOG_ERRORS,
  updateCatalogBulkSpecsSchema,
  updateCatalogSpecsSchema,
  type CatalogBulkSpecResultDTO,
  type UpdateCatalogBulkSpecsInput,
  type CatalogFunctionMatrixDTO,
  type CatalogModelSpecsDTO,
  type UpdateCatalogSpecsInput,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogSpecsService } from './catalog-specs.service.js';
import { BAD_CATALOG_FUNCTION, CATALOG_NOT_FOUND } from './catalog.errors.js';

/** The declared spec, of one model and of all of them. */
@ApiTags('Product catalog')
@Controller('catalog')
export class CatalogSpecsController {
  constructor(private readonly specs: CatalogSpecsService) {}

  @Get('models/:modelId/specs')
  @CatalogPermission('read')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model)
  get(@Param('modelId', ID) modelId: number): Promise<CatalogModelSpecsDTO> {
    return this.specs.get(modelId);
  }

  @Put('models/:modelId/specs')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.model,
    CATALOG_ERRORS.changed,
    BAD_CATALOG_FUNCTION,
    CATALOG_ERRORS.functionRetired,
  )
  save(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
    @Body({ schema: updateCatalogSpecsSchema }) body: UpdateCatalogSpecsInput,
  ): Promise<CatalogModelSpecsDTO> {
    return this.specs.save(me, modelId, body);
  }

  @Put('specs')
  @CatalogPermission('edit')
  @ApiErrorCodes(
    CATALOG_NOT_FOUND.model,
    CATALOG_ERRORS.modelRetired,
    CATALOG_ERRORS.changed,
    BAD_CATALOG_FUNCTION,
    CATALOG_ERRORS.functionRetired,
  )
  saveMany(
    @CurrentUser() me: AuthUser,
    @Body({ schema: updateCatalogBulkSpecsSchema }) body: UpdateCatalogBulkSpecsInput,
  ): Promise<CatalogBulkSpecResultDTO> {
    return this.specs.saveMany(me, body);
  }

  @Get('function-matrix')
  @CatalogPermission('read')
  matrix(): Promise<CatalogFunctionMatrixDTO> {
    return this.specs.matrix();
  }
}
