import { Controller, Get, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  listCatalogModelRunsQuerySchema,
  type CatalogCompareDTO,
  type CatalogModelRunDTO,
  type ListCatalogModelRunsQuery,
  type Paged,
} from '@tmt/shared';
import { ApiErrorCodes, CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import { ID } from '../../common/http/params.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogTestsService } from './catalog-tests.service.js';
import { CATALOG_NOT_FOUND } from './catalog.errors.js';

/** The runs behind the units: what was already tested. */
@ApiTags('Product catalog')
@Controller('catalog')
export class CatalogTestsController {
  constructor(private readonly tests: CatalogTestsService) {}

  @Get('compare')
  @CatalogPermission('read')
  compare(@CurrentUser() me: AuthUser): Promise<CatalogCompareDTO> {
    return this.tests.compare(me);
  }

  @Get('models/:modelId/runs')
  @CatalogPermission('read')
  @ApiErrorCodes(CATALOG_NOT_FOUND.model)
  runsOfModel(
    @CurrentUser() me: AuthUser,
    @Param('modelId', ID) modelId: number,
    @Query({ schema: listCatalogModelRunsQuerySchema }) query: ListCatalogModelRunsQuery,
  ): Promise<Paged<CatalogModelRunDTO>> {
    return this.tests.runsOfModel(me, modelId, query);
  }
}
