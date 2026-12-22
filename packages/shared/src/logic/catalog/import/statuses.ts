/** What happens to each model of the file, and the warnings of the reader that matter. */
import type { CatalogImportModelDTO } from '../../../dto-catalog-import';
import { catalogCodeKey } from '../codes';
import type { CatalogImportFindings } from './answers';
import type { CatalogImportPair } from './models';
import type { CatalogWorkbook } from './workbook';

/** A model of the file with what was found about it; a rename is found elsewhere. */
export interface CatalogImportModelFindings extends CatalogImportFindings {
  pair: CatalogImportPair;
}
type Warnings = CatalogImportFindings['warnings'];

/** The warnings of the reader with the model to open; marks of a column that is not read are not told. */
export function catalogReaderWarnings(
  file: CatalogWorkbook,
  results: readonly CatalogImportModelFindings[],
  read: ReadonlySet<string>,
): Warnings {
  const ids = new Map(
    results.map((r) => [catalogCodeKey(r.pair.file.code), r.pair.stored?.id ?? null]),
  );
  return file.warnings
    .filter((w) => w.kind !== 'mark_unreadable' || read.has(w.headerKey))
    .map((w) => ({
      ...w,
      modelId: 'code' in w ? (ids.get(catalogCodeKey(w.code)) ?? null) : null,
    }));
}

type Status = CatalogImportModelDTO['status'];

export function catalogModelStatus(
  { pair, changes, warnings, problems }: CatalogImportModelFindings,
  renames: CatalogImportFindings['changes'],
  fromReader: Warnings,
): Status {
  const { file, stored } = pair;
  if (!stored) return 'added';
  const renamed = renames.some((c) => c.kind === 'renamed' && c.modelId === stored.id);
  if (renamed || changes.length > 0 || problems.length > 0) return 'changed';
  const warned = fromReader.some(
    (w) => 'code' in w && catalogCodeKey(w.code) === catalogCodeKey(file.code),
  );
  return warned || warnings.length > 0 ? 'warning' : 'same';
}

export function countCatalogStatuses(
  results: readonly CatalogImportModelFindings[],
  renames: CatalogImportFindings['changes'],
  fromReader: Warnings,
) {
  const all = results.map((r) => catalogModelStatus(r, renames, fromReader));
  const count = (status: Status) => all.filter((s) => s === status).length;
  return {
    models: all.length,
    added: count('added'),
    changed: count('changed'),
    warningOnly: count('warning'),
    same: count('same'),
  };
}
