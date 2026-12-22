import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  catalogHistoryQuerySchema,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryQuery,
} from '@tmt/shared';
import { CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CatalogHistoryService } from './catalog-history.service.js';

/** Who changed what in the catalog. */
@ApiTags('Product catalog')
@Controller('catalog/history')
export class CatalogHistoryController {
  constructor(private readonly history: CatalogHistoryService) {}

  @Get()
  @CatalogPermission('read')
  list(
    @Query({ schema: catalogHistoryQuerySchema }) q: CatalogHistoryQuery,
  ): Promise<CatalogHistoryEntryDTO[]> {
    return this.history.list(q);
  }
}
