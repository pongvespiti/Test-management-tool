import { Controller, Get, Query, Res, type StreamableFile } from '@nestjs/common';
import { ApiProduces, ApiTags } from '@nestjs/swagger';
import { catalogMatrixExportQuerySchema, type CatalogMatrixExportQuery } from '@tmt/shared';
import type { Response } from 'express';
import { CatalogPermission } from '../../common/decorators/auth.decorators.js';
import { XLSX_MIME, xlsxDownload } from '../execution/http-files.js';
import { CatalogMatrixExportService } from './catalog-matrix-export.service.js';

@ApiTags('Product catalog')
@Controller('catalog/function-matrix')
export class CatalogMatrixExportController {
  constructor(private readonly exports: CatalogMatrixExportService) {}

  /** The declared spec of the models that fit the filters, as an Excel workbook. */
  @Get('export.xlsx')
  @CatalogPermission('read')
  @ApiProduces(XLSX_MIME)
  async workbook(
    @Query({ schema: catalogMatrixExportQuerySchema }) query: CatalogMatrixExportQuery,
    @Res({ passthrough: true }) res: Response,
  ): Promise<StreamableFile> {
    const { fileName, buffer } = await this.exports.workbook(query);
    return xlsxDownload(res, fileName, buffer);
  }
}
