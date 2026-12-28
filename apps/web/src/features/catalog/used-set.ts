import type { CatalogClassDTO, CatalogUsedSetDTO } from '@tmt/shared';

/**
 * A set of a class to put right: a period of it (`CatalogPeriodDTO` fits), or a set that only runs
 * still have (`id` null). Those have no start or end; "not known" would be a different thing.
 */
export interface UsedSet {
  id: number | null;
  set: CatalogUsedSetDTO;
  validFrom: string | null;
  validTo: string | null;
}

/** The set `setId` of the class: its newest period, else as one that only runs have. */
export function usedSetOf(cls: CatalogClassDTO, setId: number): UsedSet | null {
  const period = cls.periods.find((p) => p.set.id === setId);
  if (period) return period;
  const set = cls.linkedSets.find((s) => s.id === setId);
  return set ? { id: null, set, validFrom: null, validTo: null } : null;
}
