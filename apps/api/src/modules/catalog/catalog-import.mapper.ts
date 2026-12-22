import {
  countCatalogImportChoices,
  type CatalogImportDecisions,
  type CatalogImportDetailDTO,
  type CatalogImportDiffDTO,
  type CatalogImportDTO,
  type CatalogImportStatsDTO,
} from '@tmt/shared';
import type { ImportDetailRow, ImportRow } from './catalog-import.queries.js';

export function toCatalogImportDTO(i: ImportRow): CatalogImportDTO {
  return {
    id: i.id,
    fileName: i.fileName,
    sheet: i.sheet,
    importedBy: i.createdBy,
    importedAt: i.createdAt.toISOString(),
    stats: i.stats as unknown as CatalogImportStatsDTO,
  };
}

export function toCatalogImportDetailDTO(i: ImportDetailRow): CatalogImportDetailDTO {
  const { summary, changes, warnings } = i.diff as unknown as CatalogImportDiffDTO;
  return {
    ...toCatalogImportDTO(i),
    summary,
    changes,
    warnings,
    choiceCount: countCatalogImportChoices(i.decisions as unknown as CatalogImportDecisions),
  };
}
