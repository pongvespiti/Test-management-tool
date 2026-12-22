import {
  CATALOG_CONTROL_PATHS,
  type CatalogHistoryCell,
  type CatalogMergeSpec,
  type CatalogSpecValue,
} from '@tmt/shared';
import { specRow, type CatalogChangeRow } from './catalog-change-rows.js';

interface MergedFunction {
  id: number;
  name: string;
  specs: readonly CatalogMergeSpec[];
}

const valuesByCell = (specs: readonly CatalogMergeSpec[]) => {
  const values = new Map(specs.map((s) => [`${s.modelId}:${s.controlPath}`, s.value]));
  return (modelId: number, controlPath: CatalogMergeSpec['controlPath']) =>
    values.get(`${modelId}:${controlPath}`);
};

/** The models whose spec a merge changes: those where the duplicate has a known value. */
export const mergedModelIds = (duplicate: readonly CatalogMergeSpec[]): number[] => [
  ...new Set(duplicate.filter((s) => s.value !== 'unknown').map((s) => s.modelId)),
];

/**
 * One history row per model, by code: what the target became, and the value the duplicate had,
 * which goes with it. So a value that was not chosen can still be looked up.
 */
export function mergedSpecRows(
  target: MergedFunction,
  duplicate: MergedFunction,
  writes: readonly CatalogMergeSpec[],
  modelCodes: ReadonlyMap<number, string>,
): CatalogChangeRow[] {
  const targetValue = valuesByCell(target.specs);
  const duplicateValue = valuesByCell(duplicate.specs);
  const writtenValue = valuesByCell(writes);
  return [...modelCodes]
    .toSorted(([, a], [, b]) => a.localeCompare(b, 'en'))
    .map(([id, code]) => {
      const before: CatalogHistoryCell[] = [];
      const after: CatalogHistoryCell[] = [];
      for (const controlPath of CATALOG_CONTROL_PATHS) {
        const add = (fn: MergedFunction, old: CatalogSpecValue, value: CatalogSpecValue) => {
          if (old === value) return;
          const cell = { functionId: fn.id, name: fn.name, controlPath };
          before.push({ ...cell, value: old });
          after.push({ ...cell, value });
        };
        const old = targetValue(id, controlPath) ?? 'unknown';
        add(target, old, writtenValue(id, controlPath) ?? old);
        add(duplicate, duplicateValue(id, controlPath) ?? 'unknown', 'unknown');
      }
      return specRow({ id, code }, before, after);
    });
}
