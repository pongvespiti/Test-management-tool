import { Module } from '@nestjs/common';
import { CatalogClassesController } from './catalog-classes.controller.js';
import { CatalogClassesService } from './catalog-classes.service.js';
import { CatalogHistoryController } from './catalog-history.controller.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { CatalogModelsController } from './catalog-models.controller.js';
import { CatalogModelsService } from './catalog-models.service.js';
import { CatalogSetsController } from './catalog-sets.controller.js';
import { CatalogSetsService } from './catalog-sets.service.js';
import { CatalogSizesController } from './catalog-sizes.controller.js';
import { CatalogSizesService } from './catalog-sizes.service.js';

/** Product catalog: AC models, their classes, sizes and SW/EEPROM sets, and the history of every change. */
@Module({
  controllers: [
    CatalogModelsController,
    CatalogClassesController,
    CatalogSetsController,
    CatalogSizesController,
    CatalogHistoryController,
  ],
  providers: [
    CatalogModelsService,
    CatalogClassesService,
    CatalogSetsService,
    CatalogSizesService,
    CatalogHistoryService,
  ],
})
export class CatalogModule {}
