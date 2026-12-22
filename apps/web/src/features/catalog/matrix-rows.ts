import {
  catalogValueCounts,
  filterCatalogByValues,
  type CatalogControlPath,
  type CatalogMatrixModelDTO,
  type CatalogValueCounts,
  type CatalogValueFilter,
} from '@tmt/shared';

export interface FunctionCount {
  counts: CatalogValueCounts;
  /** Models that fit every other filter. */
  total: number;
}

const isOf = (f: CatalogValueFilter, functionId: number, path: CatalogControlPath) =>
  f.functionId === functionId && f.controlPath === path;

/** The values chosen for one function in one control path. */
export const valuesFor = (
  filters: readonly CatalogValueFilter[],
  functionId: number,
  path: CatalogControlPath,
): CatalogValueFilter['values'] => filters.find((f) => isOf(f, functionId, path))?.values ?? [];

/**
 * How many models have each value, per function of one control path. `models` fit the filters that
 * are not about values. The own filter of a function is left out of its counts, so that the menu
 * says what each value would show.
 */
export function functionCounts(
  models: readonly CatalogMatrixModelDTO[],
  filters: readonly CatalogValueFilter[],
  functionIds: readonly number[],
  path: CatalogControlPath,
): Map<number, FunctionCount> {
  const rows = filterCatalogByValues(models, filters);
  const result = new Map<number, FunctionCount>();
  for (const [id, counts] of catalogValueCounts(rows, functionIds, path))
    result.set(id, { counts, total: rows.length });
  for (const own of filters) {
    if (own.controlPath !== path || !result.has(own.functionId)) continue;
    const others = filterCatalogByValues(
      models,
      filters.filter((f) => f !== own),
    );
    const counts = catalogValueCounts(others, [own.functionId], path).get(own.functionId)!;
    result.set(own.functionId, { counts, total: others.length });
  }
  return result;
}
