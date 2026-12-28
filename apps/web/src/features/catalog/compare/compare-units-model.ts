import {
  CATALOG_SIZE_MARK,
  catalogIdState,
  matchCatalogIds,
  matchesCatalogCode,
  normalizeCatalogId,
  type CatalogIndoorSwGroup,
  type CatalogIndoorSwGroups,
  type CatalogMatrixModelDTO,
  type CatalogUnit,
} from '@tmt/shared';

export type CompareUnit = CatalogUnit<CatalogMatrixModelDTO>;
export type CompareGroup = CatalogIndoorSwGroup<CatalogMatrixModelDTO>;
export type CompareGroups = CatalogIndoorSwGroups<CatalogMatrixModelDTO>;

export const COMPARE_VIEWS = ['all', 'shared', 'untested'] as const;
/**
 * `shared` = units whose indoor SW number another unit has too, `untested` = without an earlier test
 * of the current set.
 */
export type CompareView = (typeof COMPARE_VIEWS)[number];

export interface CompareFilter {
  /** Class code, model code or an SW number, indoor or outdoor. */
  q: string;
  view: CompareView;
  /** Ids of models; empty = every model. */
  models: readonly number[];
  /** Sold in one of these; empty = every market. */
  markets: readonly string[];
  /** Part of any of the four IDs; empty = no filter. */
  ids: string;
}

/** Of the unit itself: a search for one class does not find the other sizes of its model. */
function matchesSearch({ model, cls }: CompareUnit, q: string): boolean {
  const sw = normalizeCatalogId(q);
  return (
    [cls.code, model.code, model.code.replace(CATALOG_SIZE_MARK, '')].some((code) =>
      matchesCatalogCode(code, q),
    ) ||
    (sw !== '' &&
      [cls.currentSet?.swIndoor, cls.currentSet?.swOutdoor].some((id) => id?.includes(sw)))
  );
}

/** Every filter except the quick view. */
export function matchesUnit(unit: CompareUnit, filter: Omit<CompareFilter, 'view'>): boolean {
  const { model, cls } = unit;
  const { models, markets, ids, q } = filter;
  return (
    (models.length === 0 || models.includes(model.id)) &&
    (markets.length === 0 || markets.some((m) => model.markets.includes(m))) &&
    (normalizeCatalogId(ids) === '' || matchCatalogIds({ classes: [cls] }, ids).length > 0) &&
    matchesSearch(unit, q)
  );
}

/** A group with the units a filter leaves; the group itself stays whole. */
export interface ShownGroup {
  group: CompareGroup;
  /** At least one, in the order of the group. */
  units: CompareUnit[];
}

const isShared = (group: CompareGroup): boolean => group.units.length > 1;

/** Null = not known (yet): the view `untested` then has no units, and the page says why. */
export type UntestedCheck = ((unit: CompareUnit) => boolean) | null;

export function shownGroups(
  groups: readonly CompareGroup[],
  { view, ...filter }: CompareFilter,
  isUntested: UntestedCheck,
): ShownGroup[] {
  const isInView = (unit: CompareUnit) => view !== 'untested' || (isUntested?.(unit) ?? false);
  return groups
    .filter((group) => view !== 'shared' || isShared(group))
    .map((group) => ({
      group,
      units: group.units.filter((unit) => isInView(unit) && matchesUnit(unit, filter)),
    }))
    .filter(({ units }) => units.length > 0);
}

export const unitCount = (groups: readonly ShownGroup[]): number =>
  groups.reduce((sum, { units }) => sum + units.length, 0);

/** Units each quick view shows with the other filters as they are; undefined = not known (yet). */
export function compareViewCounts(
  groups: readonly CompareGroup[],
  filter: CompareFilter,
  isUntested: UntestedCheck,
): Record<CompareView, number | undefined> {
  const all = shownGroups(groups, { ...filter, view: 'all' }, null);
  return {
    all: unitCount(all),
    shared: unitCount(all.filter(({ group }) => isShared(group))),
    untested: isUntested
      ? all.flatMap(({ units }) => units).filter((unit) => isUntested(unit)).length
      : undefined,
  };
}

/** Units by model id and by market, for the numbers in the menus. */
export function countUnitsBy<K>(
  groups: readonly ShownGroup[],
  keysOf: (unit: CompareUnit) => readonly K[],
): Map<K, number> {
  const counts = new Map<K, number>();
  for (const unit of groups.flatMap((g) => g.units))
    for (const key of keysOf(unit)) counts.set(key, (counts.get(key) ?? 0) + 1);
  return counts;
}

/** Units without any ID that only the SW/EEPROM filter leaves out: it can never find them. */
export function countWithoutIds(units: readonly CompareUnit[], filter: CompareFilter): number {
  if (normalizeCatalogId(filter.ids) === '') return 0;
  return units.filter(
    (unit) =>
      catalogIdState(unit.cls.currentSet) === 'none' && matchesUnit(unit, { ...filter, ids: '' }),
  ).length;
}

/**
 * `first`: the others are compared with it. `compared_with`: the first unit, which the filter hides
 * and which stays so that the comparison can be read.
 */
export type CompareRole = 'first' | 'other' | 'compared_with';

export type CompareRow =
  | { kind: 'group'; key: string; shown: ShownGroup }
  | { kind: 'unit'; key: string; unit: CompareUnit; first: CompareUnit; role: CompareRole };

const unitRow = (unit: CompareUnit, first: CompareUnit, role: CompareRole): CompareRow => ({
  kind: 'unit',
  key: `unit:${unit.cls.id}`,
  unit,
  first,
  role,
});

/** The rows of the table: each group with its units below it. */
export function compareRows(groups: readonly ShownGroup[]): CompareRow[] {
  return groups.flatMap((shown): CompareRow[] => {
    const { first, swIndoor } = shown.group;
    return [
      { kind: 'group', key: `group:${swIndoor}`, shown },
      ...(shown.units.includes(first) ? [] : [unitRow(first, first, 'compared_with')]),
      ...shown.units.map((unit) => unitRow(unit, first, unit === first ? 'first' : 'other')),
    ];
  });
}
