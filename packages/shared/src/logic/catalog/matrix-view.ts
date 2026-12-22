/** The Function support table: value filters, order and counts, the same on screen and in the export. */
import type { CatalogMatrixModelDTO } from '../../dto';
import {
  CATALOG_CONTROL_PATHS,
  CATALOG_SPEC_VALUES,
  type CatalogControlPath,
  type CatalogSpecValue,
} from '../../enums';
import { catalogSpecMap, catalogSpecValue } from './specs';

/** Only models whose function has one of these values in this control path. */
export interface CatalogValueFilter {
  functionId: number;
  controlPath: CatalogControlPath;
  values: CatalogSpecValue[];
}

/** Models in the order of a function's values: `asc` = Read/Write first, `desc` = unknown first. */
export interface CatalogValueSort {
  functionId: number;
  controlPath: CatalogControlPath;
  dir: 'asc' | 'desc';
}

const PART = '.';
const ITEM = ',';

const isPath = (v: string | undefined): v is CatalogControlPath =>
  CATALOG_CONTROL_PATHS.some((p) => p === v);
const functionIdOf = (v: string | undefined): number | null =>
  v !== undefined && /^[1-9]\d{0,8}$/.test(v) ? Number(v) : null;

/** One filter per function and path, values in their own order; null when there is none. */
export function writeCatalogValueFilters(filters: readonly CatalogValueFilter[]): string | null {
  const items = filters
    .filter((f) => f.values.length > 0)
    .map((f) => [f.functionId, f.controlPath, ...f.values].join(PART));
  return items.length > 0 ? items.join(ITEM) : null;
}

/** `12.app.not_supported.unknown,14.remote.read_only`; parts that make no sense are left out. */
export function readCatalogValueFilters(text: string | null | undefined): CatalogValueFilter[] {
  const filters = new Map<string, CatalogValueFilter>();
  for (const item of (text ?? '').split(ITEM)) {
    const [id, path, ...wanted] = item.split(PART);
    const functionId = functionIdOf(id);
    const values = CATALOG_SPEC_VALUES.filter((v) => wanted.includes(v));
    if (functionId === null || !isPath(path) || values.length === 0) continue;
    filters.set(`${functionId}${PART}${path}`, { functionId, controlPath: path, values });
  }
  return [...filters.values()];
}

/** The filters with those of one function and path replaced; no values removes them. */
export function setCatalogValueFilter(
  filters: readonly CatalogValueFilter[],
  next: CatalogValueFilter,
): CatalogValueFilter[] {
  const same = (f: CatalogValueFilter) =>
    f.functionId === next.functionId && f.controlPath === next.controlPath;
  if (next.values.length === 0) return filters.filter((f) => !same(f));
  return filters.some(same) ? filters.map((f) => (same(f) ? next : f)) : [...filters, next];
}

export function writeCatalogValueSort(sort: CatalogValueSort | null): string | null {
  return sort && [sort.functionId, sort.controlPath, sort.dir].join(PART);
}

export function readCatalogValueSort(text: string | null | undefined): CatalogValueSort | null {
  const [id, path, dir] = (text ?? '').split(PART);
  const functionId = functionIdOf(id);
  if (functionId === null || !isPath(path) || (dir !== 'asc' && dir !== 'desc')) return null;
  return { functionId, controlPath: path, dir };
}

/** Filters and an order may name a function that is gone or was never there: those are ignored. */
export function ofKnownCatalogFunctions<T extends { functionId: number }>(
  items: readonly T[],
  functions: readonly { id: number }[],
): T[] {
  const ids = new Set(functions.map((f) => f.id));
  return items.filter((item) => ids.has(item.functionId));
}

type SpecRow = Pick<CatalogMatrixModelDTO, 'code' | 'specs'>;

/** The models that fit every value filter. */
export function filterCatalogByValues<M extends SpecRow>(
  models: readonly M[],
  filters: readonly CatalogValueFilter[],
): M[] {
  if (filters.length === 0) return [...models];
  return models.filter((m) => {
    const specs = catalogSpecMap(m.specs);
    return filters.every((f) =>
      f.values.includes(catalogSpecValue(specs, f.functionId, f.controlPath)),
    );
  });
}

/** Models with the same value keep the order they had (by code). */
export function sortCatalogByValue<M extends SpecRow>(
  models: readonly M[],
  sort: CatalogValueSort | null,
): M[] {
  if (!sort) return [...models];
  const sign = sort.dir === 'asc' ? 1 : -1;
  return models
    .map((model) => ({
      model,
      rank: CATALOG_SPEC_VALUES.indexOf(
        catalogSpecValue(catalogSpecMap(model.specs), sort.functionId, sort.controlPath),
      ),
    }))
    .toSorted((a, b) => sign * (a.rank - b.rank))
    .map((r) => r.model);
}

export type CatalogValueCounts = Record<CatalogSpecValue, number>;

/** How many models have each value, for every function of one control path. */
export function catalogValueCounts(
  models: readonly SpecRow[],
  functionIds: readonly number[],
  controlPath: CatalogControlPath,
): Map<number, CatalogValueCounts> {
  const counts = new Map<number, CatalogValueCounts>(
    functionIds.map((id) => [
      id,
      { read_write: 0, read_only: 0, not_supported: 0, unknown: models.length },
    ]),
  );
  for (const model of models)
    for (const cell of model.specs) {
      const row = cell.controlPath === controlPath ? counts.get(cell.functionId) : undefined;
      if (!row || cell.value === 'unknown') continue;
      row[cell.value] += 1;
      row.unknown -= 1;
    }
  return counts;
}

/** Models that have the function at all: Read/Write or Read only. */
export function catalogSupportedCount(counts: CatalogValueCounts): number {
  return counts.read_write + counts.read_only;
}
