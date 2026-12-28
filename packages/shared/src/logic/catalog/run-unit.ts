/**
 * The unit a run tested: which set the IDs read from it stand for, what has to be asked, and what
 * the page says of it afterwards. The API decides with `runUnitPlan`; the editor asks the same
 * function, so it asks before the press what the API would refuse.
 */
import type { CatalogClassDTO, CatalogIds } from '../../dto';
import type { CatalogProposalDTO } from '../../dto-catalog-proposals';
import type { CatalogUsedSetDTO, RunUnitAnswerDetails } from '../../dto-run-unit';
import type {
  CatalogIdPlace,
  CatalogProposalKind,
  CatalogProposalStatus,
  CatalogSetLabel,
  RunConfigurationSource,
  RunUnitCheckReason,
  RunUnitState,
} from '../../enums';
import { CATALOG_ID_PLACES } from '../../enums';
import type { RunUnitInput } from '../../schemas/run-unit';
import { catalogIdsKey, catalogIdsOf } from './ids';
import { fillNotRead, placesNotRead } from './proposals';

/** A request that waits, with the set it says is wrong (`recorded`; not used of a new set). */
type WaitingRequest = Pick<CatalogProposalDTO, 'id' | 'kind' | 'ids'> & {
  recorded: CatalogIds | null;
};

/** What the catalog knows of a class when a unit is read. */
export interface RunUnitRecord {
  /** Every set a period or a run of the class has, the current one first. */
  sets: readonly CatalogUsedSetDTO[];
  current: CatalogUsedSetDTO | null;
  waiting: readonly WaitingRequest[];
}

export function runUnitRecord({
  periods,
  linkedSets,
  waiting,
}: Pick<CatalogClassDTO, 'periods' | 'linkedSets' | 'waiting'>): RunUnitRecord {
  const current = periods.find((p) => p.validTo === null)?.set ?? null;
  const all = [...periods.map((p) => p.set), ...linkedSets];
  const sets = all.filter((set, i) => all.findIndex((s) => s.id === set.id) === i);
  return { sets, current, waiting };
}

/** What the IDs read from a unit are, before anything is asked. */
export type RunUnitMatch =
  | { match: 'known'; set: CatalogUsedSetDTO }
  | { match: 'waiting'; proposalId: number }
  /** The class has no set: these become the first one. */
  | { match: 'first' }
  /** They fit these sets, but `places` were not read. */
  | { match: 'partial'; sets: CatalogUsedSetDTO[]; places: CatalogIdPlace[] }
  /** They fit no set. `incomplete`: the recorded set only lacks the IDs of `places`. */
  | {
      match: 'different';
      recorded: CatalogUsedSetDTO | null;
      places: CatalogIdPlace[];
      incomplete: boolean;
    };

const sameIds = (a: CatalogIds, b: CatalogIds) => catalogIdsKey(a) === catalogIdsKey(b);

/** The places that were read and are not in the record like that; a place that was not read never is. */
export const readDifferences = (read: CatalogIds, recorded: CatalogIds): CatalogIdPlace[] =>
  CATALOG_ID_PLACES.filter((place) => read[place] !== '' && read[place] !== recorded[place]);

function findWaiting(waiting: readonly WaitingRequest[], ids: CatalogIds): number | null {
  const asks = (p: WaitingRequest) =>
    sameIds(p.ids, ids) ||
    // Of a correction, what was not read holds the recorded ID.
    (p.kind === 'id_correction' &&
      p.recorded !== null &&
      sameIds(p.ids, fillNotRead(ids, p.recorded)));
  return waiting.find(asks)?.id ?? null;
}

/** The first line of the matching table that fits. */
export function runUnitMatch(
  { sets, current, waiting }: RunUnitRecord,
  ids: CatalogIds,
): RunUnitMatch {
  const known = sets.find((set) => sameIds(set, ids));
  if (known) return { match: 'known', set: known };
  const proposalId = findWaiting(waiting, ids);
  if (proposalId !== null) return { match: 'waiting', proposalId };
  if (sets.length === 0) return { match: 'first' };
  const fitting = sets.filter((set) => readDifferences(ids, set).length === 0);
  if (fitting.length > 0) {
    const places = placesNotRead(ids).filter((place) => fitting.some((set) => set[place] !== ''));
    return { match: 'partial', sets: fitting, places };
  }
  const recorded = current ?? sets[0]!;
  const places = readDifferences(ids, recorded);
  const incomplete = places.every((place) => recorded[place] === '');
  return { match: 'different', recorded, places, incomplete };
}

/** What the run says of the day and the results of its test. */
export interface RunUnitTest {
  testedOn: string | null;
  /** A case of the run has a result already. */
  hasResults: boolean;
}

type SetLabel = Pick<CatalogUsedSetDTO, 'label' | 'finalisedOn'>;

const isBeforeFinal = ({ label, finalisedOn }: SetLabel, testedOn: string | null) =>
  label === 'final' && finalisedOn !== null && testedOn !== null && testedOn < finalisedOn;

/** A Final set may have been tested as Develop: only the tester knows. */
export const asksRunLabel = (set: SetLabel, { testedOn, hasResults }: RunUnitTest): boolean =>
  set.label === 'final' && (hasResults || isBeforeFinal(set, testedOn));

/** Every label that changes on its own only goes from Final to Develop. */
export const lowerRunLabel = (set: CatalogSetLabel, run: CatalogSetLabel): CatalogSetLabel =>
  set === 'final' && run === 'final' ? 'final' : 'develop';

/** What a save does. `ask`: nothing, the reading needs an answer first. */
export type RunUnitPlan =
  | {
      step: 'link';
      set: CatalogUsedSetDTO;
      ids: CatalogIds;
      label: CatalogSetLabel;
      answered: boolean;
    }
  | { step: 'join'; proposalId: number; ids: CatalogIds; label: CatalogSetLabel }
  | {
      step: 'request';
      kind: CatalogProposalKind;
      /** As read, for the run. */
      ids: CatalogIds;
      /** What the request asks for: a correction keeps the recorded ID where nothing was read. */
      requested: CatalogIds;
      wrongSetId: number | null;
      label: CatalogSetLabel;
    }
  | { step: 'ask'; details: RunUnitAnswerDetails }
  /** The chosen set is not one of the class, or not that of the IDs. */
  | { step: 'set_differs' };

type Reading = Pick<
  RunUnitInput,
  'configurationId' | 'label' | 'kind' | 'wrongConfigurationId' | CatalogIdPlace
>;

const NO_ANSWER: RunUnitAnswerDetails = {
  ask: [],
  sets: [],
  places: [],
  incomplete: false,
  recorded: null,
};

const askFor = (details: Partial<RunUnitAnswerDetails>): RunUnitPlan => ({
  step: 'ask',
  details: { ...NO_ANSWER, ...details },
});

/** A set chosen from the list without typing gives its four IDs as the reading. */
export const readingIds = (typed: CatalogIds, chosen: CatalogIds | null): CatalogIds =>
  catalogIdsOf(chosen && placesNotRead(typed).length === CATALOG_ID_PLACES.length ? chosen : typed);

/** Links a reading to a set of the class. */
export function linkRunUnit(
  set: CatalogUsedSetDTO,
  ids: CatalogIds,
  answer: CatalogSetLabel | undefined,
  test: RunUnitTest,
): RunUnitPlan {
  if (set.label === 'develop') return { step: 'link', set, ids, label: 'develop', answered: false };
  if (answer === undefined && asksRunLabel(set, test)) return askFor({ ask: ['label'] });
  const answered = answer !== undefined;
  return { step: 'link', set, ids, label: answer ?? 'final', answered };
}

/** An answer that is no longer needed is not looked at. */
export function runUnitPlan(
  record: RunUnitRecord,
  reading: Reading,
  test: RunUnitTest,
): RunUnitPlan {
  const { configurationId, kind, label } = reading;
  const chosen = record.sets.find((set) => set.id === configurationId) ?? null;
  if (configurationId !== null && !chosen) return { step: 'set_differs' };
  const ids = readingIds(reading, chosen);
  if (chosen && readDifferences(ids, chosen).length > 0) return { step: 'set_differs' };

  const found = runUnitMatch(record, ids);
  if (found.match === 'known') {
    // Exactly the IDs of another set than the chosen one.
    if (chosen && chosen.id !== found.set.id) return { step: 'set_differs' };
    return linkRunUnit(found.set, ids, label, test);
  }
  if (chosen) return linkRunUnit(chosen, ids, label, test);
  if (found.match === 'partial')
    return askFor({ ask: ['set'], sets: found.sets, places: found.places });
  if (found.match === 'waiting') {
    if (label === undefined) return askFor({ ask: ['label'] });
    return { step: 'join', proposalId: found.proposalId, ids, label };
  }
  if (found.match === 'first') {
    if (label === undefined) return askFor({ ask: ['label'] });
    const isNew = { kind: 'new_configuration', requested: ids, wrongSetId: null } as const;
    return { step: 'request', ...isNew, ids, label };
  }

  const { recorded, places, incomplete } = found;
  const isCorrection = kind === 'id_correction';
  // The record changed since the person said which ID is wrong.
  const isStale = isCorrection && reading.wrongConfigurationId !== recorded!.id;
  if (kind === undefined || isStale || label === undefined) {
    const ask: RunUnitAnswerDetails['ask'] = [];
    if (kind === undefined || isStale) ask.push('kind');
    if (label === undefined) ask.push('label');
    return askFor({ ask, places, incomplete, recorded });
  }
  const requested = isCorrection ? fillNotRead(ids, recorded!) : ids;
  // With what was not read filled in, it can be a request that waits.
  const proposalId = findWaiting(record.waiting, requested);
  if (proposalId !== null) return { step: 'join', proposalId, ids, label };
  const wrongSetId = isCorrection ? recorded!.id : null;
  return { step: 'request', kind, ids, requested, wrongSetId, label };
}

/** The unit of a run as it is stored; null = no row. */
export interface RunUnitFacts {
  source: RunConfigurationSource;
  /** As read. */
  ids: CatalogIds;
  set: CatalogIds | null;
  /** A correction moved the run to `set`. */
  corrected: boolean;
  proposal: {
    status: CatalogProposalStatus;
    /** The IDs that were approved. */
    approved: CatalogIds | null;
  } | null;
}

/** The first state that fits. A place that was not read is never compared. */
export function runUnitState(unit: RunUnitFacts | null): RunUnitState {
  if (!unit) return 'not_recorded';
  const { ids, set, proposal } = unit;
  if (unit.source === 'copied') return 'unconfirmed';
  if (!set) {
    // A reading without a set always has its request; an approved one links the run.
    if (proposal?.status === 'rejected' || proposal?.status === 'withdrawn') return proposal.status;
    return 'waiting';
  }
  if (unit.corrected && readDifferences(ids, set).length > 0) return 'corrected_later';
  if (proposal?.approved)
    return readDifferences(ids, proposal.approved).length > 0 ? 'approved_other' : 'approved';
  return 'known';
}

/** The test date was moved before the day the set became Final, and nobody said what was tested. */
export const runLabelIsOpen = (
  { label, labelAnswered }: { label: CatalogSetLabel | null; labelAnswered: boolean },
  set: SetLabel | null,
  testedOn: string | null,
): boolean => label === 'final' && !labelAnswered && set !== null && isBeforeFinal(set, testedOn);

/** Why the question before a plan is completed names the run; null = it does not. */
export function runUnitCheckReason(
  state: RunUnitState,
  { labelQuestion, planHasUnits }: { labelQuestion: boolean; planHasUnits: boolean },
): RunUnitCheckReason | null {
  switch (state) {
    case 'unconfirmed':
    case 'waiting':
    case 'rejected':
    case 'withdrawn':
      return state;
    case 'not_recorded':
      return planHasUnits ? state : null;
    default:
      return labelQuestion ? 'label' : null;
  }
}
