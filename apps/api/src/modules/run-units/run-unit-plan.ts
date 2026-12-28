import {
  catalogIdsKey,
  catalogIdsOf,
  readingIds,
  runUnitPlan,
  type RunUnitInput,
  type RunUnitPlan,
  type RunUnitRecord,
  type RunUnitTest,
} from '@tmt/shared';
import { linkedSetsOf } from '../catalog/catalog-run-links.js';
import { toCatalogUsedSetDTO } from '../catalog/catalog-set.mapper.js';
import { classRetired } from '../catalog/catalog.errors.js';
import type { ClassOfModelRow } from '../catalog/catalog.queries.js';
import { unitAnswerRequired, unitSetDiffers } from './run-unit.errors.js';
import type { RunUnitRow } from './run-units.queries.js';

/** What `runUnitPlan` compares a reading with: every set the class uses or used, and its requests. */
function recordOf(cls: ClassOfModelRow, timeZone: string): RunUnitRecord {
  const current = cls.periods.find((p) => p.validTo === null)?.configuration ?? null;
  const all = [
    ...(current ? [current] : []),
    ...cls.periods.map((p) => p.configuration),
    ...linkedSetsOf(cls),
  ];
  const sets = [...new Map(all.map((set) => [set.id, set])).values()];
  return {
    sets: sets.map((set) => toCatalogUsedSetDTO(set, timeZone)),
    current: current && toCatalogUsedSetDTO(current, timeZone),
    waiting: cls.proposals.map((p) => ({
      id: p.id,
      kind: p.kind,
      ids: catalogIdsOf(p),
      recorded: p.configuration && catalogIdsOf(p.configuration),
    })),
  };
}

/** What a save does; everything else is refused. */
export type SavePlan = Exclude<RunUnitPlan, { step: 'ask' | 'set_differs' }>;

/**
 * The run is linked to a set with this reading already: nothing is matched again. So Develop or
 * Final can be answered alone, and a link that an approval or a correction gave stays.
 */
export function isSameReading(old: RunUnitRow, input: RunUnitInput): boolean {
  const { configurationId } = old;
  if (configurationId === null || old.classId !== input.classId) return false;
  if (input.configurationId !== null && input.configurationId !== configurationId) return false;
  const chosen = input.configurationId === null ? null : old.configuration;
  return catalogIdsKey(old) === catalogIdsKey(readingIds(input, chosen));
}

/** What to do with a new reading; throws what it needs, or why it cannot be. */
export function planReading(
  cls: ClassOfModelRow,
  old: RunUnitRow | null,
  input: RunUnitInput,
  test: RunUnitTest,
  timeZone: string,
): SavePlan {
  const isRetired = cls.retiredAt !== null || cls.model.retiredAt !== null;
  if (isRetired && old?.classId !== cls.id) throw classRetired(cls.code);
  const record = recordOf(cls, timeZone);
  // A run of a retired class can only be linked to a set that the class has.
  const plan = runUnitPlan(isRetired ? { ...record, waiting: [] } : record, input, test);
  const isNew =
    record.sets.length === 0 ||
    plan.step === 'request' ||
    (plan.step === 'ask' && plan.details.ask.includes('kind'));
  if (isRetired && isNew) throw classRetired(cls.code);
  if (plan.step === 'ask') throw unitAnswerRequired(plan.details);
  if (plan.step === 'set_differs') throw unitSetDiffers();
  return plan;
}
