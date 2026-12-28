/**
 * Requests to change the SW/EEPROM IDs of a class: which values they ask for and what an approval
 * does. The API decides with `proposalStep`, and the page shows `proposalEffect`, which asks the
 * same function: what the person reads before the press is what happens.
 */
import type { CatalogIds, CatalogSetClassDTO, CatalogSetDTO } from '../../dto';
import type { CatalogProposalDTO, CatalogProposalPeriodDTO } from '../../dto-catalog-proposals';
import {
  CATALOG_ID_PLACES,
  type CatalogIdPlace,
  type CatalogProposalKind,
  type CatalogSetLabel,
} from '../../enums';
import { catalogIdsKey, catalogIdsOf } from './ids';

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

type Periods = readonly CatalogProposalPeriodDTO[];

const hasIds = (set: CatalogIds, ids: CatalogIds) => catalogIdsKey(set) === catalogIdsKey(ids);

/** The set with these IDs that the class uses or used. */
export const usedSetByIds = (periods: Periods, ids: CatalogIds): CatalogSetDTO | null =>
  periods.find((p) => hasIds(p.set, ids))?.set ?? null;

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
  periods: Periods,
  { kind, ids, wrongSetId }: ProposalChoice,
): ProposalStep {
  const used = usedSetByIds(periods, ids);
  if (kind === 'new_configuration') {
    return used ? { step: 'nothing', set: used } : { step: 'record' };
  }
  if (periods.length === 0) return { step: 'refused', problem: 'no_set' };
  const wrong = periods.find((p) => p.set.id === wrongSetId)?.set;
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
    } & WithLabel);

export function proposalEffect(periods: Periods, input: ProposalEffectInput): ProposalEffect {
  const labelled = (label: CatalogSetLabel): WithLabel => ({
    label,
    labelStays: label !== input.label,
  });
  const step = proposalStep(periods, input);
  switch (step.step) {
    case 'refused':
      return step;
    case 'nothing':
      return { ...step, ...labelled(step.set.label) };
    case 'record': {
      const current = periods.find((p) => p.validTo === null) ?? null;
      const sameStart = current !== null && current.validFrom === input.validFrom;
      const start = current?.validFrom ?? null;
      const isBefore = start !== null && input.testedOn !== null && input.testedOn < start;
      return {
        step: 'record',
        validFrom: input.validFrom,
        previous: current && !sameStart ? current.set : null,
        replaced: current && sameStart ? current.set : null,
        readBefore: isBefore ? start : null,
        ...labelled(input.existingSet?.label ?? input.label),
      };
    }
    case 'correct': {
      const isChosen = (c: CatalogSetClassDTO) => input.classIds.includes(c.id);
      return {
        ...step,
        corrected: input.otherClasses.filter(isChosen),
        kept: input.otherClasses.filter((c) => !isChosen(c)),
        ...labelled(input.existingSet?.label ?? step.wrong.label),
      };
    }
  }
}
