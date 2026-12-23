/** Units of the catalog and which of them share an indoor SW number. */
import { CATALOG_ID_PLACES } from '../../enums';
import { classesInUse, type CatalogClassIds, type CatalogModelIds } from './ids';

export interface CatalogUnitClass extends CatalogClassIds {
  size: number;
}

/** What the rules need of a model; one that says nothing about `retiredAt` is in use. */
export interface CatalogUnitModel extends CatalogModelIds<CatalogUnitClass> {
  code: string;
  retiredAt?: string | null;
}

/** A class in use of a model in use, with its current set. */
export interface CatalogUnit<M extends CatalogUnitModel = CatalogUnitModel> {
  model: M;
  cls: M['classes'][number];
}

export interface CatalogIndoorSwGroup<M extends CatalogUnitModel = CatalogUnitModel> {
  swIndoor: string;
  /** The unit the others are compared with; also the first of `units`. */
  first: CatalogUnit<M>;
  /** `first`, then the others by model code and size. */
  units: CatalogUnit<M>[];
  /** Each model once, by code: the spec belongs to the model, so compare these. */
  models: M[];
}

export interface CatalogIndoorSwGroups<M extends CatalogUnitModel = CatalogUnitModel> {
  /** Groups with more units first, then by number. */
  groups: CatalogIndoorSwGroup<M>[];
  /** Units without a set, or with a set that has no indoor SW number. */
  withoutNumber: CatalogUnit<M>[];
}

// One collator for all: `localeCompare` is slow with a thousand units.
const collator = new Intl.Collator('en', { numeric: true });

const recordedIds = ({ cls }: CatalogUnit): number =>
  CATALOG_ID_PLACES.filter((place) => cls.currentSet && cls.currentSet[place] !== '').length;

/** The units of the models in use, by model code and then size. */
export function catalogUnits<M extends CatalogUnitModel>(models: readonly M[]): CatalogUnit<M>[] {
  return models
    .filter((model) => (model.retiredAt ?? null) === null)
    .toSorted((a, b) => collator.compare(a.code, b.code))
    .flatMap((model) =>
      classesInUse(model)
        .toSorted((a, b) => a.size - b.size)
        .map((cls) => ({ model, cls })),
    );
}

/** `units` in order and not empty. */
function toGroup<M extends CatalogUnitModel>(
  swIndoor: string,
  units: readonly CatalogUnit<M>[],
): CatalogIndoorSwGroup<M> {
  // The workbook fills only the indoor IDs of one class, so the first by code may have gaps.
  const first = units.reduce((best, u) => (recordedIds(u) > recordedIds(best) ? u : best));
  return {
    swIndoor,
    first,
    units: [first, ...units.filter((u) => u !== first)],
    models: [...new Set(units.map((u) => u.model))],
  };
}

export function groupByIndoorSw<M extends CatalogUnitModel>(
  models: readonly M[],
): CatalogIndoorSwGroups<M> {
  const byNumber = new Map<string, CatalogUnit<M>[]>();
  const withoutNumber: CatalogUnit<M>[] = [];
  for (const unit of catalogUnits(models)) {
    const number = unit.cls.currentSet?.swIndoor ?? '';
    const units = byNumber.get(number);
    if (number === '') withoutNumber.push(unit);
    else if (units) units.push(unit);
    else byNumber.set(number, [unit]);
  }
  const groups = [...byNumber]
    .map(([number, units]) => toGroup(number, units))
    .toSorted(
      (a, b) => b.units.length - a.units.length || collator.compare(a.swIndoor, b.swIndoor),
    );
  return { groups, withoutNumber };
}
