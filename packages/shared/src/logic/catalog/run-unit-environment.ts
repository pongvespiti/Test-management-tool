/**
 * The environment of a run and the unit that was read. The environment stays the text the reports
 * print: TMT only fills empty rows, replaces its own old text and empties what it filled in.
 */
import type { CatalogIds, EnvEntryDTO } from '../../dto';
import type {
  RunUnitEnvBy,
  RunUnitEnvDifference,
  RunUnitEnvEntry,
  RunUnitEnvPlace,
} from '../../dto-run-unit';
import type { CatalogIdPlace } from '../../enums';
import { CATALOG_ID_PLACES } from '../../enums';
import { envKey } from '../env-dimensions';
import { isCatalogId, normalizeCatalogId } from './ids';

/** The class code and the IDs of a unit, as the rows of an environment hold them. */
export interface RunUnitEnvValues extends CatalogIds {
  classCode: string;
}

const EEPROM = ['eeprom', 'eprom', 'epprom'];

interface IdLabels {
  /** Without a side: an ID like that is the one of the indoor unit. */
  plain: string[];
  /** With a side, where the word ID may stand too. */
  names: Record<string, string[]>;
}

const ID_LABELS: Record<CatalogIdPlace, IdLabels> = {
  swIndoor: {
    plain: ['swid', 'softwareid'],
    names: { sw: ['indoor', 'ind'], software: ['indoor'] },
  },
  swOutdoor: {
    plain: [],
    names: { sw: ['outdoor', 'od', 'odu'], software: ['outdoor', 'od'] },
  },
  eepromIndoor: {
    plain: EEPROM.flatMap((word) => [word, `${word}id`]),
    names: Object.fromEntries(EEPROM.map((word) => [word, ['indoor', 'ind']])),
  },
  eepromOutdoor: {
    plain: [],
    names: Object.fromEntries(EEPROM.map((word) => [word, ['outdoor', 'od', 'odu']])),
  },
};

const PLACES: ReadonlyMap<string, RunUnitEnvPlace> = new Map<string, RunUnitEnvPlace>([
  ['unitmodel', 'classCode'],
  ...CATALOG_ID_PLACES.flatMap((place) => {
    const { plain, names } = ID_LABELS[place];
    const sided = Object.entries(names).flatMap(([name, sides]) =>
      sides.flatMap((side) => [name + side, `${name}id${side}`, `${name}${side}id`]),
    );
    return [...plain, ...sided].map((label): [string, RunUnitEnvPlace] => [label, place]);
  }),
]);

/** What a label says of the unit, by its letters and digits; null = nothing (also "SW" alone). */
export const runUnitEnvPlace = (label: string): RunUnitEnvPlace | null =>
  PLACES.get(label.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')) ?? null;

/** Another spelling of an ID or of a class code is not another value. */
function sameValue(place: RunUnitEnvPlace, a: string, b: string): boolean {
  return place === 'classCode'
    ? envKey(a) === envKey(b)
    : normalizeCatalogId(a) === normalizeCatalogId(b);
}

export interface RunUnitEnvironment {
  environment: EnvEntryDTO[];
  /** The rows that say what was read, to remember with the unit. */
  entries: RunUnitEnvEntry[];
  /** Indexes of the rows that got another value. */
  changed: number[];
}

/**
 * The environment when a unit is saved; `read` null = the unit is removed. `entries`: those that
 * were remembered at the last save, also when the run was copied since.
 */
export function runUnitEnvironment(
  environment: readonly EnvEntryDTO[],
  entries: readonly RunUnitEnvEntry[],
  read: RunUnitEnvValues | null,
): RunUnitEnvironment {
  const remembered: RunUnitEnvEntry[] = [];
  const changed: number[] = [];
  // Two rows can have one label; each has its own entry, in their order.
  const left = [...entries];
  const next = environment.map((row, i) => {
    const place = runUnitEnvPlace(row.label);
    if (!place) return { ...row };
    const value = read?.[place] ?? '';
    const at = left.findIndex(
      (e) => envKey(e.label) === envKey(row.label) && sameValue(place, e.value, row.value),
    );
    const old = at < 0 ? undefined : left.splice(at, 1)[0];
    const isEmpty = row.value.trim() === '';
    const remember = (by: RunUnitEnvBy, text: string) =>
      remembered.push({ label: row.label, value: text, by });
    if (value !== '' && !isEmpty && sameValue(place, row.value, value)) {
      remember(old?.by ?? 'typed', row.value);
      return { ...row };
    }
    if (value !== '' && (isEmpty || old)) {
      remember('filled', value);
      changed.push(i);
      return { ...row, value };
    }
    if (value === '' && !isEmpty && old?.by === 'filled') {
      changed.push(i);
      return { ...row, value: '' };
    }
    return { ...row };
  });
  return { environment: next, entries: remembered, changed };
}

/** The rows that say something else than what was read. A place that was not read is not compared. */
export function runUnitEnvDifferences(
  environment: readonly EnvEntryDTO[],
  read: RunUnitEnvValues,
): RunUnitEnvDifference[] {
  return environment.flatMap(({ label, value }) => {
    const place = runUnitEnvPlace(label);
    if (!place || value.trim() === '' || read[place] === '') return [];
    if (sameValue(place, value, read[place])) return [];
    return [{ label, place, environment: value, read: read[place] }];
  });
}

/** What the environment says of a unit; null = nothing. A text that cannot be an ID is left out. */
export function runUnitFromEnvironment(
  environment: readonly EnvEntryDTO[],
): RunUnitEnvValues | null {
  const found: RunUnitEnvValues = {
    classCode: '',
    swIndoor: '',
    swOutdoor: '',
    eepromIndoor: '',
    eepromOutdoor: '',
  };
  for (const { label, value } of environment) {
    const place = runUnitEnvPlace(label);
    if (!place || found[place] !== '') continue;
    if (place === 'classCode') found.classCode = value.trim();
    else if (isCatalogId(value)) found[place] = normalizeCatalogId(value);
  }
  return Object.values(found).some((value) => value !== '') ? found : null;
}
