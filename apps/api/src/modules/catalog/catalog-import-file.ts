import { createHash } from 'node:crypto';
import { readCatalogWorkbook } from '@tmt/excel';
import type { CatalogWorkbook } from '@tmt/shared';
import { engine, importFile } from '../imports/imports.service.js';
import type { MultipartFile } from '../storage/upload.service.js';
import { importEmpty } from './catalog.errors.js';

export interface CatalogImportFile {
  fileName: string;
  sha256: string;
  workbook: CatalogWorkbook;
}

/** Reads the uploaded workbook, with the limits of the case import. Nothing of it is kept. */
export async function readCatalogImportFile(
  file: MultipartFile | undefined,
): Promise<CatalogImportFile> {
  const { fileName, buffer } = importFile(file);
  const workbook = await engine(() => readCatalogWorkbook(buffer, fileName));
  if (workbook.models.length === 0) throw importEmpty(workbook.sheet);
  return { fileName, sha256: createHash('sha256').update(buffer).digest('hex'), workbook };
}
