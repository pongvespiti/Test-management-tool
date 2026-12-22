import {
  CATALOG_ID_PLACES,
  matchCatalogIds,
  type CatalogClassRefDTO,
  type CatalogIdPlace,
  type CatalogPeriodDTO,
} from '@tmt/shared';
import { parseDateOnly } from '@/components/common/date-input';
import { formatLocalDate } from '@/lib/date-format';
import { formatDate } from '@/lib/format';
import type { TFunction } from '@/lib/i18n';

/** Name of each ID; it always says indoor or outdoor (English keys). */
export const PLACE_NAMES: Record<CatalogIdPlace, string> = {
  swIndoor: 'SW indoor',
  swOutdoor: 'SW outdoor',
  eepromIndoor: 'EEPROM indoor',
  eepromOutdoor: 'EEPROM outdoor',
};

/** "SW indoor, EEPROM indoor". */
export const placesText = (places: readonly CatalogIdPlace[], t: TFunction): string =>
  places.map((place) => t(PLACE_NAMES[place])).join(', ');

/** Date of a start or end; null = not known. */
export const startText = (validFrom: string | null, t: TFunction): string =>
  validFrom === null ? t('Start not known') : formatDate(validFrom);

/**
 * "Nov 14 – Nov 26, 2026" or "Dec 8, 2026 – now". The end is the day the next set starts; the year
 * of the start is left out when the end has the same.
 */
export function periodText(
  { validFrom, validTo }: Pick<CatalogPeriodDTO, 'validFrom' | 'validTo'>,
  t: TFunction,
): string {
  const start = parseDateOnly(validFrom);
  const sameYear = validTo !== null && validFrom?.slice(0, 4) === validTo.slice(0, 4);
  const from = start && sameYear ? formatLocalDate(start, 'dayMonth') : startText(validFrom, t);
  return `${from} – ${validTo === null ? t('now|period') : formatDate(validTo)}`;
}

/** The set the class uses now. */
export const currentPeriodOf = (cls: {
  periods: readonly CatalogPeriodDTO[];
}): CatalogPeriodDTO | null => cls.periods.find((p) => p.validTo === null) ?? null;

export interface MatchLine {
  sizes: number[];
  place: CatalogIdPlace;
  id: string;
}

/** Which classes have the text and where, classes with the same ID in the same place together. */
export function matchLines(
  model: { classes: readonly CatalogClassRefDTO[] },
  text: string,
): MatchLine[] {
  const matches = matchCatalogIds(model, text);
  const lines: MatchLine[] = [];
  for (const place of CATALOG_ID_PLACES) {
    for (const { cls, places } of matches) {
      if (!places.includes(place) || !cls.currentSet) continue;
      const id = cls.currentSet[place];
      const line = lines.find((l) => l.place === place && l.id === id);
      if (line) line.sizes.push(cls.size);
      else lines.push({ sizes: [cls.size], place, id });
    }
  }
  return lines;
}
