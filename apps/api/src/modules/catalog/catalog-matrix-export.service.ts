import { Injectable } from '@nestjs/common';
import { functionMatrixWorkbook } from '@tmt/excel';
import { safeFileName, type CatalogMatrixExportQuery } from '@tmt/shared';
import { AppConfig } from '../../config/app-config.js';
import { dateInZone, dateTimeInZone } from '../execution/report-time.js';
import { catalogMatrixSheetData } from './catalog-matrix-export.js';
import { CatalogSpecsService } from './catalog-specs.service.js';

/** Function support as an Excel workbook. */
@Injectable()
export class CatalogMatrixExportService {
  constructor(
    private readonly specs: CatalogSpecsService,
    private readonly config: AppConfig,
  ) {}

  async workbook(query: CatalogMatrixExportQuery): Promise<{ fileName: string; buffer: Buffer }> {
    const now = new Date();
    const zone = this.config.reportTimezone;
    const data = catalogMatrixSheetData(
      await this.specs.matrix(),
      query,
      dateTimeInZone(now, zone),
    );
    return {
      fileName: `${safeFileName(`Function support ${dateInZone(now, zone)}`)}.xlsx`,
      buffer: await functionMatrixWorkbook(data),
    };
  }
}
