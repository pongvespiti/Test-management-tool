import type { FunctionMatrixSheetData } from '@tmt/excel';
import {
  filterCatalogByValues,
  filterCatalogFunctions,
  filterCatalogMatrixModels,
  normalizeCatalogId,
  ofKnownCatalogFunctions,
  sortCatalogByValue,
  type CatalogFunctionMatrixDTO,
  type CatalogMatrixExportQuery,
} from '@tmt/shared';

/** The rows, order and columns that the page Function support shows for the same filters. */
export function catalogMatrixSheetData(
  matrix: CatalogFunctionMatrixDTO,
  query: CatalogMatrixExportQuery,
  exportedAt: string,
): FunctionMatrixSheetData {
  const { q, markets, ids, fq, path } = query;
  // Like the page: a group, or a function to filter or sort by, that is not there (any more) does
  // nothing.
  const groupName = matrix.functions.find((f) => f.groupName === query.group)?.groupName ?? null;
  const values = ofKnownCatalogFunctions(query.values, matrix.functions);
  const sort = ofKnownCatalogFunctions(query.sort ? [query.sort] : [], matrix.functions)[0] ?? null;
  const found = filterCatalogMatrixModels(matrix.models, { q, markets, ids });
  return {
    models: sortCatalogByValue(filterCatalogByValues(found, values), sort),
    functions: filterCatalogFunctions(matrix.functions, { q: fq, groupName }),
    allFunctions: matrix.functions,
    modelTotal: matrix.models.length,
    filters: { q, markets, ids: normalizeCatalogId(ids), groupName, functionQ: fq, values, sort },
    path,
    exportedAt,
  };
}
