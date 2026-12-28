import type {
  CatalogConfiguration,
  CatalogProposal,
  Prisma,
  RunConfiguration,
  TestRun,
} from '@tmt/database';
import { catalogIdsOf, runLabelIsOpen, runUnitState, type RunUnitState } from '@tmt/shared';
import { dateOnly } from '../../common/users/user-refs.js';
import { toCatalogUsedSetDTO } from './catalog-set.mapper.js';

/** What `stateOfUnit` reads beside the unit itself. */
export const UNIT_STATE_INCLUDE = {
  configuration: true,
  proposal: { select: { status: true, decidedConfiguration: true } },
} satisfies Prisma.RunConfigurationInclude;

type StoredUnit = RunConfiguration & {
  configuration: CatalogConfiguration | null;
  proposal:
    | (Pick<CatalogProposal, 'status'> & { decidedConfiguration: CatalogConfiguration | null })
    | null;
};

/** `labelQuestion`: whether Develop or Final is asked again, because the test date was moved. */
export function stateOfUnit(
  unit: StoredUnit | null,
  run: Pick<TestRun, 'testedDate'>,
  timeZone: string,
): { state: RunUnitState; labelQuestion: boolean } {
  if (!unit) return { state: 'not_recorded', labelQuestion: false };
  const { configuration: set, proposal } = unit;
  const state = runUnitState({
    source: unit.source,
    ids: catalogIdsOf(unit),
    set,
    corrected: unit.correctedAt !== null,
    proposal: proposal && { status: proposal.status, approved: proposal.decidedConfiguration },
  });
  const used = set && toCatalogUsedSetDTO(set, timeZone);
  return { state, labelQuestion: runLabelIsOpen(unit, used, dateOnly(run.testedDate)) };
}
