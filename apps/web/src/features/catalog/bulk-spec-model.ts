import {
  catalogSpecKey,
  catalogSpecMap,
  catalogSpecValue,
  type CatalogControlPath,
  type CatalogFunctionMatrixDTO,
  type CatalogFunctionRefDTO,
  type CatalogMatrixModelDTO,
  type CatalogSpecValue,
  type CatalogStaleModelCellDTO,
  type UpdateCatalogBulkSpecsInput,
} from '@tmt/shared';

/** The pure part of "edit the spec of several models". */

export type BulkChange = UpdateCatalogBulkSpecsInput['changes'][number];
/** The new value per function and control path (`catalogSpecKey`); absent = keep as it is. */
export type BulkChoices = ReadonlyMap<string, CatalogSpecValue>;

export interface SnapshotModel {
  id: number;
  code: string;
  specs: ReadonlyMap<string, CatalogSpecValue>;
}

/** What the person saw when the panel opened; every `seen` comes from here, never from a refetch. */
export interface BulkSnapshot {
  models: readonly SnapshotModel[];
  functions: readonly CatalogFunctionRefDTO[];
}

export function takeSnapshot(
  models: readonly CatalogMatrixModelDTO[],
  functions: CatalogFunctionMatrixDTO['functions'],
): BulkSnapshot {
  return {
    models: models.map((m) => ({ id: m.id, code: m.code, specs: catalogSpecMap(m.specs) })),
    functions,
  };
}

export const bulkCellKey = (c: {
  modelId: number;
  functionId: number;
  controlPath: CatalogControlPath;
}) => `${c.modelId}:${catalogSpecKey(c.functionId, c.controlPath)}`;

export interface BulkPlan {
  /** Cells that get another value, by function, control path and model. */
  writes: BulkChange[];
  /** Cells that have the chosen value already; sent too, so that a change by others is noticed. */
  same: BulkChange[];
}

export function planBulk(
  snapshot: BulkSnapshot,
  functionIds: readonly number[],
  paths: readonly CatalogControlPath[],
  choices: BulkChoices,
): BulkPlan {
  const plan: BulkPlan = { writes: [], same: [] };
  for (const functionId of functionIds)
    for (const controlPath of paths) {
      const value = choices.get(catalogSpecKey(functionId, controlPath));
      if (!value) continue;
      for (const model of snapshot.models) {
        const seen = catalogSpecValue(model.specs, functionId, controlPath);
        const cell = { modelId: model.id, functionId, controlPath, value, seen };
        (seen === value ? plan.same : plan.writes).push(cell);
      }
    }
  return plan;
}

export const tickedWrites = (plan: BulkPlan, unticked: ReadonlySet<string>) =>
  plan.writes.filter((c) => !unticked.has(bulkCellKey(c)));

/** What a save sends: the ticked changes and the cells that are the same already. */
export const bulkPayload = (plan: BulkPlan, unticked: ReadonlySet<string>): BulkChange[] => [
  ...tickedWrites(plan, unticked),
  ...plan.same,
];

/** How many of the models have each value now. */
export function tallyValues(
  snapshot: BulkSnapshot,
  functionId: number,
  controlPath: CatalogControlPath,
): ReadonlyMap<CatalogSpecValue, number> {
  const counts = new Map<CatalogSpecValue, number>();
  for (const model of snapshot.models) {
    const value = catalogSpecValue(model.specs, functionId, controlPath);
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return counts;
}

/** The snapshot after a conflict: the stale cells now read what the person has been shown. */
export function renewSnapshot(
  snapshot: BulkSnapshot,
  stale: readonly Pick<
    CatalogStaleModelCellDTO,
    'modelId' | 'functionId' | 'controlPath' | 'value'
  >[],
): BulkSnapshot {
  return {
    ...snapshot,
    models: snapshot.models.map((model) => {
      const own = stale.filter((c) => c.modelId === model.id);
      if (own.length === 0) return model;
      const specs = new Map(model.specs);
      for (const c of own) specs.set(catalogSpecKey(c.functionId, c.controlPath), c.value);
      return { ...model, specs };
    }),
  };
}
