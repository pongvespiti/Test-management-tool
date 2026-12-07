import type { CaseSetDTO } from '@tmt/shared';

export interface CaseSetGroup {
  suiteId: number;
  suiteName: string;
  sets: CaseSetDTO[];
}

/** Search of the case sets: name, description or suite (needle already lower-case). */
export function caseSetMatches(set: CaseSetDTO, needle: string): boolean {
  if (!needle) return true;
  return [set.name, set.description ?? '', set.suiteName].some((v) =>
    v.toLowerCase().includes(needle),
  );
}

/** Case sets in one group per suite, suites by name, sets in the order the server sent them. */
export function groupCaseSetsBySuite(sets: readonly CaseSetDTO[]): CaseSetGroup[] {
  const groups = new Map<number, CaseSetGroup>();
  for (const set of sets) {
    const group = groups.get(set.suiteId) ?? {
      suiteId: set.suiteId,
      suiteName: set.suiteName,
      sets: [],
    };
    group.sets.push(set);
    groups.set(set.suiteId, group);
  }
  return [...groups.values()].toSorted((a, b) => a.suiteName.localeCompare(b.suiteName));
}
