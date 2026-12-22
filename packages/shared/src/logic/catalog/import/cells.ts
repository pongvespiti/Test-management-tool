/** The declared spec: the cells of one model against the stored ones and the last file. */
import { CATALOG_CONTROL_PATHS } from '../../../enums';
import { catalogCodeKey } from '../codes';
import { catalogSpecKey } from '../specs';
import type { CatalogImportDecisions } from '../../../schemas/catalog-import';
import { noFindings, type CatalogImportAnswers, type CatalogImportFindings } from './answers';
import { catalogModelRef, type CatalogImportPair } from './models';
import type { CatalogImportCellWrite, CatalogImportReadColumn } from './types';

type ClearCell = CatalogImportDecisions['clearCells'][number];
export const clearCellKey = (c: ClearCell) =>
  `${catalogCodeKey(c.code)}:${catalogSpecKey(c.functionId, c.controlPath)}`;

/**
 * Per cell: the same as in the last file, or never different, keeps the value of TMT. A blank cell
 * keeps a known value, unless the person clears it. Any other value is taken. What the file says
 * is remembered in every case.
 */
export function compareCatalogCells(
  pair: CatalogImportPair,
  columns: ReadonlyMap<string, CatalogImportReadColumn>,
  clear: CatalogImportAnswers<ClearCell>,
): CatalogImportFindings & { writes: CatalogImportCellWrite[] } {
  const { file, stored } = pair;
  const found = { ...noFindings(), writes: [] as CatalogImportCellWrite[] };
  const specs = new Map(stored?.specs.map((s) => [catalogSpecKey(s.functionId, s.controlPath), s]));
  const place = new Map([...columns.keys()].map((key, i) => [key, i]));
  const cells = file.cells
    .filter((c) => columns.has(c.headerKey))
    .toSorted(
      (a, b) =>
        place.get(a.headerKey)! - place.get(b.headerKey)! ||
        CATALOG_CONTROL_PATHS.indexOf(a.controlPath) - CATALOG_CONTROL_PATHS.indexOf(b.controlPath),
    );
  for (const { headerKey, controlPath, value: said } of cells) {
    const { functionId, functionName } = columns.get(headerKey)!;
    const old =
      functionId === null ? undefined : specs.get(catalogSpecKey(functionId, controlPath));
    const last = old?.workbookValue ?? null;
    if (said === last) continue;
    const before = old?.value ?? 'unknown';
    const blank = said === 'unknown' && before !== 'unknown';
    let value = said;
    if (blank && functionId !== null) {
      const { code } = file;
      const key = clearCellKey({ code, functionId, controlPath });
      const cleared = clear.take(key) !== undefined;
      if (!cleared) value = before;
      found.warnings.push({
        kind: 'cell_blank',
        modelId: stored?.id ?? null,
        code,
        functionId,
        functionName,
        controlPath,
        value: before,
        cleared,
      });
    }
    found.writes.push({
      headerKey,
      functionId,
      controlPath,
      before,
      value,
      workbookValue: said,
      source: old && value === before ? old.source : 'workbook',
    });
    // An added model is one change; its values are not listed one by one.
    if (value !== before && stored) {
      found.changes.push({
        kind: 'spec',
        ...catalogModelRef(pair),
        functionId,
        functionName,
        controlPath,
        before,
        after: value,
        typedInTmt: before !== 'unknown' && before !== last && old?.source === 'manual',
      });
    }
  }
  return found;
}
