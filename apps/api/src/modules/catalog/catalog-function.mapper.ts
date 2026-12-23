import type { CatalogFunction, CatalogSpec } from '@tmt/database';
import type {
  CatalogFunctionDTO,
  CatalogFunctionRefDTO,
  CatalogMatrixModelDTO,
  CatalogSpecCellDTO,
} from '@tmt/shared';
import { iso } from '../../common/users/user-refs.js';
import type { FunctionRow } from './catalog-function.queries.js';
import { toCatalogModelDTO } from './catalog.mapper.js';
import type { ModelRow } from './catalog.queries.js';

export function toCatalogFunctionRefDTO(f: CatalogFunction): CatalogFunctionRefDTO {
  return {
    id: f.id,
    groupName: f.groupName,
    groupOrder: f.groupOrder,
    name: f.name,
    nameTh: f.nameTh,
    sortOrder: f.sortOrder,
  };
}

export function toCatalogFunctionDTO(f: FunctionRow): CatalogFunctionDTO {
  return {
    ...toCatalogFunctionRefDTO(f),
    retiredAt: iso(f.retiredAt),
    modelCount: f.specs.length,
    deletable: f.specs.length === 0 && f._count.headers === 0 && f.changePoints.length === 0,
    updatedAt: f.updatedAt.toISOString(),
  };
}

export function toCatalogSpecCellDTO({
  functionId,
  controlPath,
  value,
}: Pick<CatalogSpec, 'functionId' | 'controlPath' | 'value'>): CatalogSpecCellDTO {
  return { functionId, controlPath, value };
}

/** `specs`: the known values of the model for functions in use. */
export function toCatalogMatrixModelDTO(
  model: ModelRow,
  specs: CatalogSpecCellDTO[],
): CatalogMatrixModelDTO {
  const { id, code, markets, marketStatus, classes } = toCatalogModelDTO(model);
  return { id, code, markets, marketStatus, classes, specs };
}
