/** Merging a duplicate function into another one: which spec values the target ends up with. */
import type { CatalogMergeConflictDTO } from '../../dto';
import {
  CATALOG_CONTROL_PATHS,
  type CatalogControlPath,
  type CatalogSpecSource,
  type CatalogSpecValue,
} from '../../enums';
import type { MergeCatalogFunctionInput } from '../../schemas/catalog-functions';

/** A stored spec value of one of the two functions. */
export interface CatalogMergeSpec {
  modelId: number;
  controlPath: CatalogControlPath;
  value: CatalogSpecValue;
  workbookValue: CatalogSpecValue | null;
  source: CatalogSpecSource;
}

/** A conflict before the API adds the model code. */
export type CatalogMergeClash = Omit<CatalogMergeConflictDTO, 'modelCode'>;

export interface CatalogMergePlan {
  /** Cells the target gets or changes; all others of the target stay. */
  writes: CatalogMergeSpec[];
  /** Cells with two known values and no matching choice. Any = merge nothing. */
  unresolved: CatalogMergeClash[];
  /** How many cells get the duplicate's value without a choice. */
  movedCount: number;
}

const cellKey = (c: Pick<CatalogMergeSpec, 'modelId' | 'controlPath'>) =>
  `${c.modelId}:${c.controlPath}`;

/**
 * A known value beats `unknown`; two known values that differ need a choice. The cell takes value,
 * source and workbook value from the side that wins (the workbook value of the other side when the
 * winner has none). Without choices, `unresolved` is every conflict (the preview).
 */
export function planCatalogMerge(
  target: readonly CatalogMergeSpec[],
  duplicate: readonly CatalogMergeSpec[],
  choices: MergeCatalogFunctionInput['choices'] = [],
): CatalogMergePlan {
  const kept = new Map(target.map((s) => [cellKey(s), s]));
  const chosen = new Map(choices.map((c) => [cellKey(c), c.value]));
  const plan: CatalogMergePlan = { writes: [], unresolved: [], movedCount: 0 };
  for (const theirs of duplicate) {
    const { modelId, controlPath } = theirs;
    const ours = kept.get(cellKey(theirs));
    if (!ours) {
      plan.writes.push(theirs);
      if (theirs.value !== 'unknown') plan.movedCount += 1;
      continue;
    }
    let winner = ours;
    if (ours.value === 'unknown' && theirs.value !== 'unknown') {
      winner = theirs;
      plan.movedCount += 1;
    } else if (theirs.value !== 'unknown' && theirs.value !== ours.value) {
      const choice = chosen.get(cellKey(theirs));
      if (choice === theirs.value) winner = theirs;
      else if (choice !== ours.value) {
        plan.unresolved.push({
          modelId,
          controlPath,
          targetValue: ours.value,
          duplicateValue: theirs.value,
        });
        continue;
      }
    }
    const loser = winner === ours ? theirs : ours;
    const cell = { ...winner, workbookValue: winner.workbookValue ?? loser.workbookValue };
    if (winner !== ours || cell.workbookValue !== ours.workbookValue) plan.writes.push(cell);
  }
  plan.unresolved.sort(
    (a, b) =>
      a.modelId - b.modelId ||
      CATALOG_CONTROL_PATHS.indexOf(a.controlPath) - CATALOG_CONTROL_PATHS.indexOf(b.controlPath),
  );
  return plan;
}
