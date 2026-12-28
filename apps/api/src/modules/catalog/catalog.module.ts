import { Module } from '@nestjs/common';
import { AppSupportController } from './app-support.controller.js';
import { AppSupportService } from './app-support.service.js';
import { AppVersionsController } from './app-versions.controller.js';
import { AppVersionsService } from './app-versions.service.js';
import { CatalogClassesController } from './catalog-classes.controller.js';
import { CatalogClassesService } from './catalog-classes.service.js';
import { CatalogFunctionMergeService } from './catalog-function-merge.service.js';
import { CatalogFunctionsController } from './catalog-functions.controller.js';
import { CatalogFunctionsService } from './catalog-functions.service.js';
import { CatalogHistoryController } from './catalog-history.controller.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { CatalogImportsController } from './catalog-imports.controller.js';
import { CatalogImportsService } from './catalog-imports.service.js';
import { CatalogMatrixExportController } from './catalog-matrix-export.controller.js';
import { CatalogMatrixExportService } from './catalog-matrix-export.service.js';
import { CatalogModelsController } from './catalog-models.controller.js';
import { CatalogModelsService } from './catalog-models.service.js';
import { CatalogProposalDecisionsService } from './catalog-proposal-decisions.service.js';
import { CatalogProposalsController } from './catalog-proposals.controller.js';
import { CatalogProposalWriterService } from './catalog-proposal-writer.service.js';
import { CatalogProposalsService } from './catalog-proposals.service.js';
import { CatalogReaderService } from './catalog-reader.service.js';
import { CatalogServerFeaturesController } from './catalog-server-features.controller.js';
import { CatalogServerFeaturesService } from './catalog-server-features.service.js';
import { CatalogServerValuesController } from './catalog-server-values.controller.js';
import { CatalogServerValuesService } from './catalog-server-values.service.js';
import { CatalogTestsController } from './catalog-tests.controller.js';
import { CatalogTestsService } from './catalog-tests.service.js';
import { CatalogSetReviewsController } from './catalog-set-reviews.controller.js';
import { CatalogSetReviewsService } from './catalog-set-reviews.service.js';
import { CatalogSetsController } from './catalog-sets.controller.js';
import { CatalogSetsService } from './catalog-sets.service.js';
import { CatalogSizesController } from './catalog-sizes.controller.js';
import { CatalogSizesService } from './catalog-sizes.service.js';
import { CatalogSpecsController } from './catalog-specs.controller.js';
import { CatalogSpecsService } from './catalog-specs.service.js';

/**
 * Product catalog: AC models, their classes, sizes and SW/EEPROM sets with their change points,
 * unit functions with the declared spec, their Excel import, the app versions with the app support
 * of each model, the server features with their values, requests to change model data with their
 * decision, and the history of every change.
 */
@Module({
  controllers: [
    CatalogModelsController,
    CatalogClassesController,
    CatalogSetsController,
    CatalogSetReviewsController,
    CatalogSizesController,
    CatalogFunctionsController,
    CatalogSpecsController,
    CatalogMatrixExportController,
    CatalogImportsController,
    CatalogHistoryController,
    CatalogProposalsController,
    AppVersionsController,
    AppSupportController,
    CatalogServerFeaturesController,
    CatalogServerValuesController,
    CatalogTestsController,
  ],
  providers: [
    CatalogModelsService,
    CatalogClassesService,
    CatalogSetsService,
    CatalogSetReviewsService,
    CatalogSizesService,
    CatalogFunctionsService,
    CatalogFunctionMergeService,
    CatalogSpecsService,
    CatalogMatrixExportService,
    CatalogImportsService,
    CatalogHistoryService,
    CatalogReaderService,
    CatalogProposalWriterService,
    CatalogProposalsService,
    CatalogProposalDecisionsService,
    AppVersionsService,
    AppSupportService,
    CatalogServerFeaturesService,
    CatalogServerValuesService,
    CatalogTestsService,
  ],
  // For the unit of a run, whose reading can send, join or leave a request.
  exports: [CatalogProposalWriterService, CatalogReaderService],
})
export class CatalogModule {}
