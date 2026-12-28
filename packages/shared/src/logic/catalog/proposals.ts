/**
 * Requests to change the SW/EEPROM IDs of a class: which values they ask for and what an approval
 * does. The API decides with `proposalStep`, and the page shows `proposalEffect`, which asks the
 * same function: what the person reads before the press is what happens.
 */
import type { CatalogIds, CatalogSetClassDTO, CatalogSetDTO } from '../../dto';
import type { CatalogProposalDetailDTO, CatalogProposalDTO } from '../../dto-catalog-proposals';
import type { CatalogRunRefDTO } from '../../dto-run-unit';
import {
  CATALOG_ID_PLACES,
  type CatalogIdPlace,
  type CatalogProposalKind,
  type CatalogSetLabel,
} from '../../enums';
import { catalogIdsKey, catalogIdsOf } from './ids';
import { earlierCatalogPeriod, type CatalogEarlierPlace } from './periods';

/** The places without an ID: nobody read them. */
export function placesNotRead(ids: CatalogIds): CatalogIdPlace[] {
  return CATALOG_ID_PLACES.filter((place) => ids[place] === '');
}

/** An empty place among `places` gets the recorded ID: not read is never a difference. */
export function fillNotRead(
  ids: CatalogIds,
  recorded: CatalogIds,
  places: readonly CatalogIdPlace[] = CATALOG_ID_PLACES,
): CatalogIds {
  const filled = catalogIdsOf(ids);
  for (const place of places) if (filled[place] === '') filled[place] = recorded[place];
  return filled;
}

/**
 * The IDs a request asks for when it is decided as `kind`: a correction keeps the ID of `wrongSet`
 * where nothing was read, a new set leaves the place empty.
 */
export function proposalIds(
  { ids, notRead }: Pick<CatalogProposalDTO, 'ids' | 'notRead'>,
  kind: CatalogProposalKind,
  wrongSet: CatalogIds | null,
): CatalogIds {
  const read = catalogIdsOf(ids);
  for (const place of notRead) read[place] = '';
  return kind === 'id_correction' && wrongSet ? fillNotRead(read, wrongSet, notRead) : read;
}

/**
 * The start of a new set: the day of the test; without one, or with one that has not come, the day
 * the request was sent. `today` and `sentOn` are days in the time zone of the reports.
 */
export function proposedStart(
  testedOn: string | null,
  { sentOn, today }: { sentOn: string; today: string },
): string {
  return testedOn !== null && testedOn <= today ? testedOn : sentOn;
}

/**
 * The day the unit of a request was read. After its run was read again, the oldest test of the
 * runs that are left counts.
 */
export function proposalReadOn({
  evidence,
  runs,
  runLeftAt,
}: Pick<CatalogProposalDTO, 'evidence' | 'runs' | 'runLeftAt'>): string | null {
  return runLeftAt !== null && runs.length > 0 ? runs[0]!.testedOn : evidence.testedOn;
}

/** What is recorded for the class: its periods, and the sets that only its runs still have. */
export type ProposalRecord = Pick<CatalogProposalDetailDTO, 'periods' | 'linkedSets'>;

const hasIds = (set: CatalogIds, ids: CatalogIds) => catalogIdsKey(set) === catalogIdsKey(ids);

const usedSets = ({ periods, linkedSets }: ProposalRecord): CatalogSetDTO[] => [
  ...periods.map((p) => p.set),
  ...linkedSets,
];

export interface ProposalChoice {
  kind: CatalogProposalKind;
  ids: CatalogIds;
  /** The set to put right; null for a new set. */
  wrongSetId: number | null;
}

/**
 * What an approval has to do. `nothing`: the class has the set already, so no record changes.
 * `no_set`: there is nothing to correct. `wrong_set_gone`: the class no longer uses the wrong set.
 */
export type ProposalStep =
  | { step: 'nothing'; set: CatalogSetDTO }
  | { step: 'record' }
  | { step: 'correct'; wrong: CatalogSetDTO }
  | { step: 'refused'; problem: 'no_set' | 'wrong_set_gone' };

export function proposalStep(
  record: ProposalRecord,
  { kind, ids, wrongSetId }: ProposalChoice,
): ProposalStep {
  const sets = usedSets(record);
  const used = sets.find((set) => hasIds(set, ids));
  if (kind === 'new_configuration') {
    return used ? { step: 'nothing', set: used } : { step: 'record' };
  }
  if (sets.length === 0) return { step: 'refused', problem: 'no_set' };
  const wrong = sets.find((set) => set.id === wrongSetId);
  if (!wrong)
    return used ? { step: 'nothing', set: used } : { step: 'refused', problem: 'wrong_set_gone' };
  return hasIds(wrong, ids) ? { step: 'nothing', set: wrong } : { step: 'correct', wrong };
}

export interface ProposalEffectInput extends ProposalChoice {
  /** The label asked for. */
  label: CatalogSetLabel;
  /** Start of a new set; null = not known. */
  validFrom: string | null;
  /** Of all classes: the set that has these IDs already. */
  existingSet: CatalogSetDTO | null;
  /** The other classes that have the wrong set, and those of them to correct too. */
  otherClasses: readonly CatalogSetClassDTO[];
  classIds: readonly number[];
  /** The runs linked to the wrong set, of the class and of `otherClasses`. */
  wrongSetRuns: readonly CatalogRunRefDTO[];
  testedOn: string | null;
}

interface WithLabel {
  /** The label the set has afterwards. */
  label: CatalogSetLabel;
  /** It is not the one asked for: a request never changes the label of a set that exists. */
  labelStays: boolean;
}

/** What is true after an approval ("If you approve"). */
export type ProposalEffect =
  | Extract<ProposalStep, { step: 'refused' }>
  | ({ step: 'nothing'; set: CatalogSetDTO } & WithLabel)
  | ({
      step: 'record';
      validFrom: string | null;
      /**
       * The unit was read before the current set started: the set is saved as an earlier one that
       * ends on this day, and the current set stays. Null = it becomes the current set.
       */
      validTo: string | null;
      /** The earlier set that ends on `validFrom` then; null = none does. */
      shortened: CatalogSetDTO | null;
      /** Why such a start is refused; null = it is not. */
      startProblem: Extract<CatalogEarlierPlace, { place: 'refused' }> | null;
      /** The set that becomes the previous one; null = the first set of the class, or `replaced`. */
      previous: CatalogSetDTO | null;
      /** The set recorded for the same start: the new one takes its place in the record. */
      replaced: CatalogSetDTO | null;
      /** The unit was read before the recorded set started, on this day; else null. */
      readBefore: string | null;
    } & WithLabel)
  | ({
      step: 'correct';
      wrong: CatalogSetDTO;
      /** Other classes with the wrong set: those that are corrected too, and those that keep it. */
      corrected: CatalogSetClassDTO[];
      kept: CatalogSetClassDTO[];
      /** Runs that move to the right set, and those whose class is not corrected. */
      movedRuns: CatalogRunRefDTO[];
      keptRuns: CatalogRunRefDTO[];
    } & WithLabel);

export function proposalEffect(record: ProposalRecord, input: ProposalEffectInput): ProposalEffect {
  const labelled = (label: CatalogSetLabel): WithLabel => ({
    label,
    labelStays: label !== input.label,
  });
  const step = proposalStep(record, input);
  switch (step.step) {
    case 'refused':
      return step;
    case 'nothing':
      return { ...step, ...labelled(step.set.label) };
    case 'record': {
      const current = record.periods.find((p) => p.validTo === null) ?? null;
      const sameStart = current !== null && current.validFrom === input.validFrom;
      const start = current?.validFrom ?? null;
      const isBefore = start !== null && input.testedOn !== null && input.testedOn < start;
      const earlier = earlierCatalogPeriod(record.periods, input.validFrom, input.testedOn);
      const becomesCurrent = earlier.place === 'not_before';
      return {
        step: 'record',
        validFrom: input.validFrom,
        validTo: earlier.place === 'earlier' ? earlier.validTo : null,
        shortened: earlier.place === 'earlier' ? (earlier.shortened?.set ?? null) : null,
        startProblem: earlier.place === 'refused' ? earlier : null,
        previous: becomesCurrent && current && !sameStart ? current.set : null,
        replaced: current && sameStart ? current.set : null,
        readBefore: isBefore ? start : null,
        ...labelled(input.existingSet?.label ?? input.label),
      };
    }
    case 'correct': {
      const isChosen = (c: CatalogSetClassDTO) => input.classIds.includes(c.id);
      const keepsIt = (run: CatalogRunRefDTO) =>
        input.otherClasses.some((c) => c.id === run.classId && !isChosen(c));
      return {
        ...step,
        corrected: input.otherClasses.filter(isChosen),
        kept: input.otherClasses.filter((c) => !isChosen(c)),
        movedRuns: input.wrongSetRuns.filter((run) => !keepsIt(run)),
        keptRuns: input.wrongSetRuns.filter(keepsIt),
        ...labelled(input.existingSet?.label ?? step.wrong.label),
      };
    }
  }
}
