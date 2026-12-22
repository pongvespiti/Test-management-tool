/** SW and EEPROM IDs of a class: how they are written, which are missing, which changed. */
import type { CatalogIds } from '../../dto';
import { CATALOG_ID_PLACES, type CatalogIdPlace } from '../../enums';

const ID_CHARACTERS = /^[A-Za-z0-9 _./-]*$/;

const oneSpaced = (raw: string) => raw.trim().replace(/\s+/g, ' ');

/** The ID as it is stored and compared: trimmed, upper case, one space for any white space. */
export function normalizeCatalogId(raw: string): string {
  return oneSpaced(raw).toUpperCase();
}

/** Only letters, digits, space, `-`, `_`, `.`, `/`. */
export function hasCatalogIdCharacters(raw: string): boolean {
  // Tested before the case changes: upper case turns some foreign letters into plain ones.
  return ID_CHARACTERS.test(oneSpaced(raw));
}

/** Empty (not recorded), or allowed characters with at least one letter or digit. */
export function isCatalogId(raw: string): boolean {
  const id = oneSpaced(raw);
  return id === '' || (hasCatalogIdCharacters(id) && /[A-Za-z0-9]/.test(id));
}

/** Only the four IDs of a set. */
export function catalogIdsOf({
  swIndoor,
  swOutdoor,
  eepromIndoor,
  eepromOutdoor,
}: CatalogIds): CatalogIds {
  return { swIndoor, swOutdoor, eepromIndoor, eepromOutdoor };
}

/** Two sets with the same key are the same set; an ID never holds a tab. */
export function catalogIdsKey(ids: CatalogIds): string {
  return CATALOG_ID_PLACES.map((place) => ids[place]).join('\t');
}

/** `complete`: four IDs; `partial`: at least one is missing; `none`: no set. */
export type CatalogIdState = 'complete' | 'partial' | 'none';

export function catalogIdState(set: CatalogIds | null): CatalogIdState {
  const recorded = set ? CATALOG_ID_PLACES.filter((place) => set[place] !== '').length : 0;
  if (recorded === 0) return 'none';
  return recorded === CATALOG_ID_PLACES.length ? 'complete' : 'partial';
}

/** What the ID rules need of a model with its classes. */
export interface CatalogModelIds<C extends CatalogClassIds = CatalogClassIds> {
  classes: readonly C[];
}
export interface CatalogClassIds {
  retiredAt: string | null;
  currentSet: CatalogIds | null;
}

export const classesInUse = <C extends CatalogClassIds>(model: CatalogModelIds<C>): C[] =>
  model.classes.filter((c) => c.retiredAt === null);

/** "3 of 4": the classes in use, those with all four IDs and those without any. */
export function catalogIdCounts(model: CatalogModelIds): {
  total: number;
  complete: number;
  none: number;
} {
  const states = classesInUse(model).map((c) => catalogIdState(c.currentSet));
  return {
    total: states.length,
    complete: states.filter((s) => s === 'complete').length,
    none: states.filter((s) => s === 'none').length,
  };
}

/** True when a class in use has not all four IDs; a model without a class in use misses none. */
export function modelMissesIds(model: CatalogModelIds): boolean {
  const { total, complete } = catalogIdCounts(model);
  return complete < total;
}

/** Which of the four IDs differ. */
export function changedIds(older: CatalogIds, newer: CatalogIds): CatalogIdPlace[] {
  return CATALOG_ID_PLACES.filter((place) => older[place] !== newer[place]);
}

export interface CatalogIdMatch<C> {
  cls: C;
  /** Where the text was found. */
  places: CatalogIdPlace[];
}

/** The classes in use whose current set has the text in an ID; an empty text matches nothing. */
export function matchCatalogIds<C extends CatalogClassIds>(
  model: CatalogModelIds<C>,
  text: string,
): CatalogIdMatch<C>[] {
  const wanted = normalizeCatalogId(text);
  if (wanted === '') return [];
  return classesInUse(model)
    .map((cls) => ({
      cls,
      places: CATALOG_ID_PLACES.filter((place) => cls.currentSet?.[place].includes(wanted)),
    }))
    .filter((match) => match.places.length > 0);
}
