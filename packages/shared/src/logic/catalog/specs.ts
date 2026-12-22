/** Declared spec of the functions of a model: reading cells, saving changes, the matrix filter. */
import type { CatalogMatrixModelDTO, CatalogSpecCellDTO } from '../../dto';
import type { CatalogControlPath, CatalogSpecValue } from '../../enums';
import type { UpdateCatalogSpecsInput } from '../../schemas/catalog-functions';
import { matchCatalogIds, normalizeCatalogId } from './ids';
import { matchesCatalogModelCode } from './list-filter';

/** Stands for one cell of one model. */
export function catalogSpecKey(functionId: number, controlPath: CatalogControlPath): string {
  return `${functionId}:${controlPath}`;
}

export function catalogSpecMap(
  specs: readonly CatalogSpecCellDTO[],
): Map<string, CatalogSpecValue> {
  return new Map(specs.map((s) => [catalogSpecKey(s.functionId, s.controlPath), s.value]));
}

/** No cell means the same as `unknown`. */
export function catalogSpecValue(
  specs: ReadonlyMap<string, CatalogSpecValue>,
  functionId: number,
  controlPath: CatalogControlPath,
): CatalogSpecValue {
  return specs.get(catalogSpecKey(functionId, controlPath)) ?? 'unknown';
}

export interface CatalogSpecWrite extends CatalogSpecCellDTO {
  before: CatalogSpecValue;
}

export interface CatalogSpecPlan {
  /** Cells that are not as the person saw them, with the stored value. Any = save nothing. */
  stale: CatalogSpecCellDTO[];
  /** Only the values that change. */
  writes: CatalogSpecWrite[];
}

/** What one save of a model's spec does; `stored` = the cells of the model. */
export function planCatalogSpecChanges(
  stored: readonly CatalogSpecCellDTO[],
  changes: UpdateCatalogSpecsInput['changes'],
): CatalogSpecPlan {
  const values = catalogSpecMap(stored);
  const plan: CatalogSpecPlan = { stale: [], writes: [] };
  for (const { functionId, controlPath, value, seen } of changes) {
    const before = catalogSpecValue(values, functionId, controlPath);
    if (before !== seen) plan.stale.push({ functionId, controlPath, value: before });
    else if (before !== value) plan.writes.push({ functionId, controlPath, value, before });
  }
  return plan;
}

export interface CatalogMatrixModelFilter {
  /** Model code or class code. */
  q: string;
  /** A model fits when it is sold in one of these; empty = every market. */
  markets: readonly string[];
  /** Part of an SW or EEPROM ID of a current set; empty = no filter. */
  ids: string;
}

export function filterCatalogMatrixModels<
  M extends Pick<CatalogMatrixModelDTO, 'code' | 'markets' | 'classes'>,
>(models: readonly M[], { q, markets, ids }: CatalogMatrixModelFilter): M[] {
  return models.filter(
    (m) =>
      matchesCatalogModelCode(m, q) &&
      (markets.length === 0 || markets.some((market) => m.markets.includes(market))) &&
      (normalizeCatalogId(ids) === '' || matchCatalogIds(m, ids).length > 0),
  );
}
