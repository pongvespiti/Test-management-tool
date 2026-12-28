import type { CatalogChangedDetails, RunUnitDTO } from '@tmt/shared';

/**
 * Who changed the unit between what the person saw and what is stored: a new reading, the decision
 * of its request or a correction. Empty when the unit does not say (Back to Develop, a removal).
 */
export function unitChange(seen: RunUnitDTO, now: RunUnitDTO): Partial<CatalogChangedDetails> {
  const { reading, proposal, correction } = now;
  if (reading && reading.at !== seen.reading?.at) {
    return { changedBy: reading.by ?? undefined, changedAt: reading.at };
  }
  const decision = proposal?.status !== seen.proposal?.status ? proposal?.decision : null;
  if (decision) return { changedBy: decision.by ?? undefined, changedAt: decision.at };
  if (correction && correction.at !== seen.correction?.at) {
    return { changedBy: correction.by ?? undefined, changedAt: correction.at };
  }
  return {};
}
