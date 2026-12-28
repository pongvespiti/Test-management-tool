import type { CatalogClass, CatalogConfiguration, CatalogModel } from '@tmt/database';
import {
  catalogIdsOf,
  type CatalogSetClassDTO,
  type CatalogSetDTO,
  type CatalogUsedSetDTO,
} from '@tmt/shared';
import { localDate } from '../reports/report-dates.js';

export function toCatalogSetDTO(set: CatalogConfiguration): CatalogSetDTO {
  return { id: set.id, ...catalogIdsOf(set), label: set.label };
}

/** With the calendar day it became Final, to compare a test date with. */
export const toCatalogUsedSetDTO = (
  set: CatalogConfiguration,
  timeZone: string,
): CatalogUsedSetDTO => ({
  ...toCatalogSetDTO(set),
  finalisedOn: set.finalisedAt && localDate(set.finalisedAt, timeZone),
});

type NamedClass = Pick<CatalogClass, 'id' | 'code' | 'modelId' | 'retiredAt'> & {
  size: { size: number };
  model: Pick<CatalogModel, 'code' | 'retiredAt'>;
};

/** A class as the lists of sets and requests name it. */
export function toCatalogSetClassDTO(c: NamedClass): CatalogSetClassDTO {
  return {
    id: c.id,
    code: c.code,
    size: c.size.size,
    modelId: c.modelId,
    modelCode: c.model.code,
    retired: c.retiredAt !== null || c.model.retiredAt !== null,
  };
}
