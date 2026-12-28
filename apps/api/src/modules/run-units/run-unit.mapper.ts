import type {
  CatalogConfiguration,
  CatalogProposal,
  Prisma,
  RunConfiguration,
  TestRun,
} from '@tmt/database';
import {
  catalogIdsOf,
  placesNotRead,
  runLabelIsOpen,
  runUnitEnvDifferences,
  runUnitState,
  type CatalogIds,
  type CatalogUsedSetDTO,
  type RunUnitDTO,
  type RunUnitEnvEntry,
  type RunUnitFromEnvironmentDTO,
  type RunUnitOfferDTO,
  type RunUnitReadingDTO,
  type RunUnitState,
} from '@tmt/shared';
import { dateOnly, iso } from '../../common/users/user-refs.js';
import { toCatalogProposalDTO } from '../catalog/catalog-proposal.mapper.js';
import type { CatalogReader } from '../catalog/catalog-reader.service.js';
import { toCatalogSetClassDTO, toCatalogUsedSetDTO } from '../catalog/catalog-set.mapper.js';
import { envOf } from '../execution/execution.mapper.js';
import type { RunUnitRow } from './run-units.queries.js';

type StoredUnit = RunConfiguration & {
  configuration: CatalogConfiguration | null;
  proposal:
    | (Pick<CatalogProposal, 'status'> & { decidedConfiguration: CatalogConfiguration | null })
    | null;
};

/** `label`: whether Develop or Final is asked again, because the test date was moved. */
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

export const envEntriesOf = ({ envEntries }: Pick<RunConfiguration, 'envEntries'>) =>
  envEntries as unknown as RunUnitEnvEntry[];

export const entriesInput = (entries: readonly RunUnitEnvEntry[]): Prisma.InputJsonValue =>
  entries.map(({ label, value, by }) => ({ label, value, by }));

/** What a copy offers: never an ID that was corrected, rejected or withdrawn meanwhile. */
function toOffer({ copiedFromRun: source, classId }: RunUnitRow): RunUnitOfferDTO | null {
  const unit = source?.unit;
  if (!unit || unit.source === 'copied' || unit.classId !== classId) return null;
  const { configuration: set, proposal } = unit;
  if (!set && proposal?.status !== 'waiting') return null;
  return {
    runId: source.id,
    runCode: source.code,
    ids: catalogIdsOf(set ?? unit),
    configurationId: set?.id ?? null,
  };
}

function toReading(unit: RunUnitRow): RunUnitReadingDTO | null {
  // Only a copy has no label that was read.
  if (unit.labelRead === null) return null;
  const ids = catalogIdsOf(unit);
  return {
    modelCode: unit.modelCode,
    classCode: unit.classCode,
    ids,
    notRead: placesNotRead(ids),
    label: unit.labelRead,
    labelAnswered: unit.labelAnswered,
    by: unit.linkedBy,
    at: unit.linkedAt.toISOString(),
  };
}

const NO_UNIT = {
  state: 'not_recorded',
  updatedAt: null,
  class: null,
  reading: null,
  set: null,
  label: null,
  labelQuestion: false,
  finalSince: false,
  labelCorrected: false,
  correction: null,
  proposal: null,
  joined: false,
  offer: null,
  differences: [],
  envEntries: [],
} satisfies Omit<RunUnitDTO, 'planCompleted' | 'fromEnvironment'>;

export const toNoUnitDTO = (
  planCompleted: boolean,
  fromEnvironment: RunUnitFromEnvironmentDTO | null,
): RunUnitDTO => ({ ...NO_UNIT, planCompleted, fromEnvironment });

const isFinalNow = (set: CatalogUsedSetDTO | null) => set?.label === 'final';

export function toRunUnitDTO(
  unit: RunUnitRow,
  { run, planCompleted }: { run: TestRun; planCompleted: boolean },
  reader: CatalogReader,
): RunUnitDTO {
  const { proposal, label } = unit;
  const { state, labelQuestion } = stateOfUnit(unit, run, reader.timeZone);
  const reading = toReading(unit);
  const set = unit.configuration && toCatalogUsedSetDTO(unit.configuration, reader.timeZone);
  const read: (CatalogIds & { classCode: string }) | null = reading && {
    ...reading.ids,
    classCode: unit.classCode,
  };
  return {
    state,
    planCompleted,
    updatedAt: iso(unit.updatedAt),
    class: toCatalogSetClassDTO(unit.class),
    reading,
    set,
    label,
    labelQuestion: labelQuestion && !planCompleted,
    finalSince: isFinalNow(set) && label === 'develop',
    labelCorrected: unit.labelRead === 'final' && label === 'develop',
    correction: unit.correctedAt && {
      by: unit.correctedBy,
      at: unit.correctedAt.toISOString(),
    },
    proposal: proposal && toCatalogProposalDTO(proposal, reader),
    joined: proposal !== null && (proposal.origin !== 'run' || proposal.runId !== unit.runId),
    offer: state === 'unconfirmed' ? toOffer(unit) : null,
    differences: read ? runUnitEnvDifferences(envOf(run), read) : [],
    envEntries: envEntriesOf(unit),
    fromEnvironment: null,
  };
}
