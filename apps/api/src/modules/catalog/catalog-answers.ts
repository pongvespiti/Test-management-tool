import type { CatalogClassDTO, CatalogModelDetailDTO } from '@tmt/shared';
import type { Db } from '../../prisma/prisma.service.js';
import { loadEarlierTests, testsOfSet } from './catalog-earlier-tests.js';
import type { CatalogReader } from './catalog-reader.service.js';
import { toCatalogClassDTO, toCatalogModelDetailDTO } from './catalog.mapper.js';
import type { ClassRow, ModelDetailRow } from './catalog.queries.js';

/** A class as the person may see it, with the earlier tests of its sets. */
export async function answerClass(
  db: Db,
  cls: ClassRow,
  reader: CatalogReader,
): Promise<CatalogClassDTO> {
  const tests = await loadEarlierTests(db, { id: cls.id }, reader.timeZone);
  return toCatalogClassDTO(cls, reader, testsOfSet(tests.get(cls.id)));
}

/** A model with its classes, as the person may see it. */
export async function answerModel(
  db: Db,
  model: ModelDetailRow,
  reader: CatalogReader,
): Promise<CatalogModelDetailDTO> {
  const tests = await loadEarlierTests(db, { modelId: model.id }, reader.timeZone);
  return toCatalogModelDetailDTO(model, reader, (classId) => testsOfSet(tests.get(classId)));
}
