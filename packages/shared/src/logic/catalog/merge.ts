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

/**
 * Which of the two functions had a column in the last imported file; `functionIds` =
 * `catalog_imports.function_ids`. The target first, as its own name is read first.
 */
export function catalogMergeLastFile(
  functionIds: readonly number[],
  targetId: number,
  duplicateId: number,
): 'target' | 'duplicate' | null {
  if (functionIds.includes(targetId)) return 'target';
  return functionIds.includes(duplicateId) ? 'duplicate' : null;
}

const cellKey = (c: Pick<CatalogMergeSpec, 'modelId' | 'controlPath'>) =>
  `${c.modelId}:${c.controlPath}`;

/**
 * A known value beats `unknown`; two known values that differ need a choice. The cell takes value
 * and source from the side that wins. Its workbook value is the one of the function in the last
 * file (`lastFile`, null = neither: the side that wins), so that the same file does not undo the
 * merge; the one of the other side when there is none. Without choices, `unresolved` is every
 * conflict (the preview).
 */
export function planCatalogMerge(
  target: readonly CatalogMergeSpec[],
  duplicate: readonly CatalogMergeSpec[],
  choices: MergeCatalogFunctionInput['choices'] = [],
  lastFile: ReturnType<typeof catalogMergeLastFile> = null,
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
    const [first, second] =
      lastFile === null ? [winner, loser] : lastFile === 'target' ? [ours, theirs] : [theirs, ours];
    const cell = { ...winner, workbookValue: first.workbookValue ?? second.workbookValue };
    if (winner !== ours || cell.workbookValue !== ours.workbookValue) plan.writes.push(cell);
  }
  plan.unresolved.sort(
    (a, b) =>
      a.modelId - b.modelId ||
      CATALOG_CONTROL_PATHS.indexOf(a.controlPath) - CATALOG_CONTROL_PATHS.indexOf(b.controlPath),
  );
  return plan;
}
