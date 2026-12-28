import {
  CATALOG_ID_PLACES,
  type CatalogCompareDTO,
  type CatalogCompareUnitDTO,
  type CatalogEarlierTestDTO,
  type CatalogIdPlace,
} from '@tmt/shared';
import type { CompareUnit } from './compare-units-model';

/** What was tested on the units; before the answer is there nothing may be called untested. */
export type CompareTests =
  | { status: 'loading' | 'failed' }
  | {
      status: 'ready';
      units: ReadonlyMap<number, CatalogCompareUnitDTO>;
      /** Codes that more than one run of the answer has. */
      repeated: ReadonlySet<string>;
    };

export function compareTestsOf(query: {
  data: CatalogCompareDTO | undefined;
  isError: boolean;
}): CompareTests {
  if (!query.data) return { status: query.isError ? 'failed' : 'loading' };
  const { units } = query.data;
  const runs = new Map<string, Set<string>>();
  for (const { tests, previous } of units)
    for (const { runCode, evidenceNo } of previous ? [previous] : tests)
      runs.set(runCode, (runs.get(runCode) ?? new Set()).add(evidenceNo));
  return {
    status: 'ready',
    units: new Map(units.map((unit) => [unit.classId, unit])),
    repeated: new Set([...runs].filter(([, ids]) => ids.size > 1).map(([code]) => code)),
  };
}

/** Undefined = not known: not read yet, or it is of another set than the one in the table. */
export function testsOfUnit(
  { cls }: CompareUnit,
  tests: CompareTests,
): CatalogCompareUnitDTO | undefined {
  const unit = tests.status === 'ready' ? tests.units.get(cls.id) : undefined;
  return unit && unit.setId === (cls.currentSet?.id ?? null) ? unit : undefined;
}

/** For the quick view "Not tested yet"; null while that is not known. */
export const untestedCheck = (tests: CompareTests): ((unit: CompareUnit) => boolean) | null =>
  tests.status === 'ready' ? (unit) => testsOfUnit(unit, tests)?.tests.length === 0 : null;

export interface WaitingId {
  /** Of the request. */
  id: number;
  place: CatalogIdPlace;
  value: string;
}

/** The IDs that waiting corrections would put in the place of those of the current set. */
export function waitingIds(
  { cls: { currentSet } }: CompareUnit,
  of: CatalogCompareUnitDTO | undefined,
): WaitingId[] {
  if (!of || !currentSet) return [];
  return of.waiting
    .filter((w) => w.kind === 'id_correction' && w.wrongSetId === currentSet.id)
    .flatMap(({ id, ids }) =>
      CATALOG_ID_PLACES.filter((place) => ids[place] !== currentSet[place]).map((place) => ({
        id,
        place,
        value: ids[place],
      })),
    );
}

/** Lines one run takes; the three cells of a run need the same number to stay side by side. */
export const testLines = (test: CatalogEarlierTestDTO, repeated: ReadonlySet<string>): number =>
  2 + (needsPlan(test, repeated) ? 1 : 0) + (test.asDevelop ? 1 : 0);

/** Runs of several plans can have one code; another project is told apart by the evidence number. */
export const needsPlan = (
  { place, runCode }: CatalogEarlierTestDTO,
  repeated: ReadonlySet<string>,
): boolean => place !== null && place.planDocNo !== '' && repeated.has(runCode);
