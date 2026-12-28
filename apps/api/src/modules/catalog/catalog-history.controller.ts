import { Controller, Get, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  catalogHistoryQuerySchema,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryQuery,
} from '@tmt/shared';
import { CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { CurrentUser } from '../../common/decorators/request.decorators.js';
import type { AuthUser } from '../../common/types/auth.js';
import { CatalogHistoryService } from './catalog-history.service.js';

/** Who changed what in the catalog. */
@ApiTags('Product catalog')
@Controller('catalog/history')
export class CatalogHistoryController {
  constructor(private readonly history: CatalogHistoryService) {}

  @Get()
  @CatalogPermission('read')
  list(
    @CurrentUser() me: AuthUser,
    @Query({ schema: catalogHistoryQuerySchema }) q: CatalogHistoryQuery,
  ): Promise<CatalogHistoryEntryDTO[]> {
    return this.history.list(me, q);
  }
}
