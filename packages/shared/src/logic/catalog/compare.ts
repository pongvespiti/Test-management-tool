/** How units differ: their SW and EEPROM IDs and the declared spec of their models. */
import type { CatalogIds, CatalogSpecCellDTO } from '../../dto';
import {
  CATALOG_CONTROL_PATHS,
  type CatalogControlPath,
  type CatalogIdPlace,
  type CatalogSpecValue,
} from '../../enums';
import { catalogSpecMap, catalogSpecValue } from './specs';

/** `unknown` = cannot be compared, because something is not recorded. It is never the same. */
export type CatalogComparison = 'same' | 'different' | 'unknown';

/** The IDs compared inside a group; the indoor SW number is what makes the group. */
export const CATALOG_COMPARED_ID_PLACES = [
  'swOutdoor',
  'eepromIndoor',
  'eepromOutdoor',
] as const satisfies readonly CatalogIdPlace[];
export type CatalogComparedIdPlace = (typeof CATALOG_COMPARED_ID_PLACES)[number];

/** Null = the unit has no set. */
type Ids = CatalogIds | null;

function compareId(first: Ids, other: Ids, place: CatalogComparedIdPlace): CatalogComparison {
  if (!first?.[place] || !other?.[place]) return 'unknown';
  return first[place] === other[place] ? 'same' : 'different';
}

/** The IDs of a unit against those of the first unit of its group. */
export function compareIds(
  first: Ids,
  other: Ids,
): Record<CatalogComparedIdPlace, CatalogComparison> {
  return {
    swOutdoor: compareId(first, other, 'swOutdoor'),
    eepromIndoor: compareId(first, other, 'eepromIndoor'),
    eepromOutdoor: compareId(first, other, 'eepromOutdoor'),
  };
}

/** What a page says of an ID of `other`. */
export type CatalogIdComparisonWord = 'same' | 'different' | 'not_recorded' | 'not_comparable';

/** `not_recorded`: `other` lacks the ID; `not_comparable`: only the first unit lacks it. */
export function catalogIdComparisonWord(
  first: Ids,
  other: Ids,
  place: CatalogComparedIdPlace,
): CatalogIdComparisonWord {
  const state = compareId(first, other, place);
  if (state !== 'unknown') return state;
  return other?.[place] ? 'not_comparable' : 'not_recorded';
}

/** `both` = a function over App and Remote together, as in the line of a group. */
export type CatalogComparePath = CatalogControlPath | 'both';

export interface CatalogSpecComparison {
  /** By function id, in the order of the functions. */
  states: Map<number, CatalogComparison>;
  /** Together always `total`. */
  counts: Record<CatalogComparison, number>;
  /** Number of functions in use. */
  total: number;
}

function compareValues(values: readonly CatalogSpecValue[]): CatalogComparison {
  const known = new Set(values.filter((v) => v !== 'unknown'));
  if (known.size > 1) return 'different';
  return known.size === 0 || values.includes('unknown') ? 'unknown' : 'same';
}

/** Different in one path wins, then unknown. */
function combine(states: readonly CatalogComparison[]): CatalogComparison {
  if (states.includes('different')) return 'different';
  return states.includes('unknown') ? 'unknown' : 'same';
}

/**
 * Compares the declared spec of two or more units, function by function.
 * `functions`: those to count, retired ones are left out. `specs`: the cells of each unit; units of
 * one model have the same ones, so each model may be given once.
 */
export function compareSpecs(
  functions: readonly { id: number; retiredAt?: string | null }[],
  specs: readonly (readonly CatalogSpecCellDTO[])[],
  path: CatalogComparePath,
): CatalogSpecComparison {
  const units = [...new Set(specs)].map(catalogSpecMap);
  const paths = path === 'both' ? CATALOG_CONTROL_PATHS : [path];
  const states = new Map<number, CatalogComparison>();
  const counts = { same: 0, different: 0, unknown: 0 };
  for (const { id, retiredAt = null } of functions) {
    if (retiredAt !== null) continue;
    const state = combine(
      paths.map((p) => compareValues(units.map((unit) => catalogSpecValue(unit, id, p)))),
    );
    states.set(id, state);
    counts[state] += 1;
  }
  return { states, counts, total: states.size };
}
