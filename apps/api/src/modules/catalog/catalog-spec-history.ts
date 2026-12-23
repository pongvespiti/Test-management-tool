import type { CatalogModel } from '@tmt/database';
import { CATALOG_CONTROL_PATHS, type CatalogSpecWrite } from '@tmt/shared';
import { type CatalogChangeRow, specRow } from './catalog-change-rows.js';

/**
 * One history row with every changed cell of a model, in the order of the functions, app before
 * remote. `names`: the functions by id, in the order of the lists.
 */
export function specChangeRow(
  model: Pick<CatalogModel, 'id' | 'code'>,
  names: ReadonlyMap<number, string>,
  writes: readonly CatalogSpecWrite[],
  reason = '',
): CatalogChangeRow {
  const order = new Map([...names.keys()].map((id, i) => [id, i]));
  const place = (w: CatalogSpecWrite) =>
    order.get(w.functionId)! * CATALOG_CONTROL_PATHS.length +
    CATALOG_CONTROL_PATHS.indexOf(w.controlPath);
  const sorted = writes.toSorted((a, b) => place(a) - place(b));
  const cells = (valueOf: (w: CatalogSpecWrite) => CatalogSpecWrite['value']) =>
    sorted.map((w) => ({
      functionId: w.functionId,
      name: names.get(w.functionId)!,
      controlPath: w.controlPath,
      value: valueOf(w),
    }));
  const row = specRow(
    model,
    cells((w) => w.before),
    cells((w) => w.value),
  );
  return reason ? { ...row, reason } : row;
}
