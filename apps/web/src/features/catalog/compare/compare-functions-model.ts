import {
  catalogSpecMap,
  compareSpecs,
  groupByIndoorSw,
  groupCatalogFunctions,
  type CatalogClassRefDTO,
  type CatalogComparePath,
  type CatalogControlPath,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
  type CatalogMatrixModelDTO,
  type CatalogSpecComparison,
  type CatalogSpecValue,
} from '@tmt/shared';

/** One unit or model has nothing to be compared with. */
export const MIN_COMPARED = 2;

/** One column of the table: a unit (a class of a model), or a whole model. */
export interface ComparedColumn {
  key: string;
  model: CatalogMatrixModelDTO;
  /** Null = the model with all its classes. */
  cls: CatalogClassRefDTO | null;
  /** The declared spec of the model (`catalogSpecMap`). */
  specs: ReadonlyMap<string, CatalogSpecValue>;
}

export interface ComparedModels {
  columns: ComparedColumn[];
  /** Ids of the address that are no model in use: retired, deleted or never there. */
  missing: number;
  /** Models in use beyond the limit; they are not compared. */
  over: number;
}

/** The units in use with this indoor SW number, the first unit of the group first. */
export function unitColumns(
  models: readonly CatalogMatrixModelDTO[],
  swIndoor: string,
): ComparedColumn[] {
  const group = groupByIndoorSw(models).groups.find((g) => g.swIndoor === swIndoor);
  if (!group) return [];
  // The spec belongs to the model: its units share one map.
  const specs = new Map(group.models.map((m) => [m, catalogSpecMap(m.specs)]));
  return group.units.map(({ model, cls }) => ({
    key: `class:${cls.id}`,
    model,
    cls,
    specs: specs.get(model)!,
  }));
}

/** The models with these ids that are in use, by code, at most `max`. */
export function modelColumns(
  models: readonly CatalogMatrixModelDTO[],
  ids: readonly number[],
  max: number,
): ComparedModels {
  const wanted = new Set(ids);
  const found = models.filter((m) => wanted.has(m.id));
  return {
    columns: found.slice(0, max).map((model) => ({
      key: `model:${model.id}`,
      model,
      cls: null,
      specs: catalogSpecMap(model.specs),
    })),
    missing: wanted.size - found.length,
    over: Math.max(0, found.length - max),
  };
}

export type SpecComparisons = Record<CatalogComparePath, CatalogSpecComparison>;

/** Every control path, and App and Remote together. */
export function compareColumns(
  functions: readonly CatalogFunctionRefDTO[],
  columns: readonly ComparedColumn[],
): SpecComparisons {
  // Once per model, however many of its units are compared.
  const specs = [...new Set(columns.map((c) => c.model.specs))];
  return {
    app: compareSpecs(functions, specs, 'app'),
    remote: compareSpecs(functions, specs, 'remote'),
    both: compareSpecs(functions, specs, 'both'),
  };
}

/** The functions to show, by group: only those that differ, or all of them. */
export function shownGroups(
  functions: readonly CatalogFunctionRefDTO[],
  { states }: CatalogSpecComparison,
  all: boolean,
): CatalogFunctionGroup<CatalogFunctionRefDTO>[] {
  return groupCatalogFunctions(
    functions.filter((f) => (all ? states.has(f.id) : states.get(f.id) === 'different')),
  );
}

/** Another control path that has differences, for when the chosen one has none. */
export const pathWithDifferences = (
  paths: readonly CatalogControlPath[],
  chosen: CatalogControlPath,
  comparisons: SpecComparisons,
): CatalogControlPath | null =>
  paths.find((p) => p !== chosen && comparisons[p].counts.different > 0) ?? null;
