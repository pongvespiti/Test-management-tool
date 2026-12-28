/**
 * What the editor of the unit of a run holds, and what it sends. The page asks `runUnitPlan` of
 * `@tmt/shared`, like the API, so it asks before the press what the API would refuse.
 */
import {
  CATALOG_ID_PLACES,
  catalogIdsKey,
  placesNotRead,
  readingIds,
  runUnitEnvironment,
  runUnitPlan,
  runUnitSchema,
  type CatalogIdPlace,
  type CatalogIds,
  type CatalogProposalKind,
  type CatalogSetLabel,
  type CatalogUsedSetDTO,
  type EnvEntryDTO,
  type RunUnitAnswerDetails,
  type RunUnitDTO,
  type RunUnitEnvEntry,
  type RunUnitFromEnvironmentDTO,
  type RunUnitInput,
  type RunUnitOfferDTO,
  type RunUnitPlan,
  type RunUnitRecord,
  type RunUnitTest,
} from '@tmt/shared';
import { IDS_ERROR_FIELD, NO_ID_TYPED, typedIds } from '@/features/catalog/set-form-model';
import { schemaErrors, type FlatErrors } from '@/lib/form-errors';

/** The entry of the list of sets under which the IDs are typed. */
export const OTHER_IDS = 'other';

export interface UnitFormValues extends CatalogIds {
  /** Null = the run has no unit. */
  modelId: string | null;
  classId: string | null;
  /** The id of a set, `OTHER_IDS`, or null = nothing chosen. */
  choice: string | null;
  /** The answer when some IDs were not read: the set that fits the others. */
  fittingSetId: string | null;
  /** The answer to "What happened?". */
  kind: CatalogProposalKind | '';
  /** Develop or Final of IDs that wait for approval. */
  newLabel: CatalogSetLabel | '';
  /** Develop or Final of a set that is Final now, but may have been tested before that. */
  testedLabel: CatalogSetLabel | '';
  note: string;
}

const NO_IDS: CatalogIds = { swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };

/** The answers belong to the IDs of one class; another class asks again. */
export const NO_ANSWERS = {
  fittingSetId: null,
  kind: '',
  newLabel: '',
  testedLabel: '',
} as const satisfies Partial<UnitFormValues>;

export const EMPTY_UNIT: UnitFormValues = {
  ...NO_IDS,
  ...NO_ANSWERS,
  modelId: null,
  classId: null,
  choice: null,
  note: '',
};

const classOf = (cls: { id: number; modelId: number } | null) =>
  cls && { modelId: String(cls.modelId), classId: String(cls.id) };

/** Read again, or IDs of a copied run: the class stays, everything else is read from the unit. */
export const readAgainValues = (
  unit: RunUnitDTO,
  choice: string | null = null,
): UnitFormValues => ({
  ...EMPTY_UNIT,
  ...classOf(unit.class),
  choice,
});

/** Change: what the run has now. */
export function changeValues(unit: RunUnitDTO): UnitFormValues {
  const { reading, set } = unit;
  if (!reading) return readAgainValues(unit);
  const isWholeSet = set !== null && catalogIdsKey(set) === catalogIdsKey(reading.ids);
  return {
    ...readAgainValues(unit, isWholeSet ? String(set.id) : OTHER_IDS),
    ...(!isWholeSet && reading.ids),
    // A request that waits keeps what its tester answered.
    newLabel: set ? '' : reading.label,
    kind: set ? '' : (unit.proposal?.kind ?? ''),
    note: (unit.proposal?.own && unit.state === 'waiting' && unit.proposal.note) || '',
  };
}

/** The IDs of the run that this one was copied from. */
export const offeredValues = (unit: RunUnitDTO, offer: RunUnitOfferDTO): UnitFormValues =>
  offer.configurationId === null
    ? { ...readAgainValues(unit, OTHER_IDS), ...offer.ids }
    : readAgainValues(unit, String(offer.configurationId));

export const environmentValues = ({
  class: cls,
  ids,
}: RunUnitFromEnvironmentDTO): UnitFormValues => ({
  ...EMPTY_UNIT,
  ...classOf(cls),
  ...ids,
  choice: placesNotRead(ids).length < CATALOG_ID_PLACES.length ? OTHER_IDS : null,
});

/** What the reading is compared with. */
export interface UnitContext {
  classId: number;
  /** The class or its model is retired: it gets no new set. */
  isRetired: boolean;
  record: RunUnitRecord;
  /** The unit the run has now; null = none, or a new run. */
  unit: RunUnitDTO | null;
  test: RunUnitTest;
}

/** `new`: of IDs that wait for approval. `tested`: of a Final set that this run may have tested before. */
export type LabelQuestion = 'new' | 'tested';

export interface UnitResolution {
  /** What is sent, with the answers that were asked for and no other. */
  input: RunUnitInput;
  /** `keep`: the run has this reading already; `retired`: a retired class gets no other IDs. */
  plan: RunUnitPlan | { step: 'keep' } | { step: 'retired' };
  /** The questions of this reading, also those that are answered. */
  asked: {
    set: RunUnitAnswerDetails | null;
    kind: RunUnitAnswerDetails | null;
    label: LabelQuestion | null;
  };
}

/** The class has no set to choose, so its IDs are typed. */
export const isTyping = ({ choice }: Pick<UnitFormValues, 'choice'>, record: RunUnitRecord) =>
  choice === OTHER_IDS || record.sets.length === 0;

/** Four IDs that the run has already are not matched again (`isSameReading` of the API). */
function isSameReading({ unit, classId }: UnitContext, input: RunUnitInput): boolean {
  if (!unit?.set || !unit.reading || unit.class?.id !== classId) return false;
  if (input.configurationId !== null && input.configurationId !== unit.set.id) return false;
  const chosen = input.configurationId === null ? null : unit.set;
  return catalogIdsKey(unit.reading.ids) === catalogIdsKey(readingIds(input, chosen));
}

/** Goes through the questions of a reading and answers those the form has an answer to. */
export function resolveUnit(values: UnitFormValues, context: UnitContext): UnitResolution {
  const { record, classId, isRetired, test } = context;
  const typing = isTyping(values, record);
  const input: RunUnitInput = {
    ...(typing ? typedIds(values) : NO_IDS),
    classId,
    configurationId: typing ? null : Number(values.choice),
    wrongConfigurationId: null,
    note: undefined,
  };
  const asked: UnitResolution['asked'] = { set: null, kind: null, label: null };

  if (isSameReading(context, input)) {
    if (!context.unit?.labelQuestion) return { input, plan: { step: 'keep' }, asked };
    asked.label = 'tested';
    if (values.testedLabel === '')
      return { input, plan: { step: 'ask', details: { ...NOTHING, ask: ['label'] } }, asked };
    return { input: { ...input, label: values.testedLabel }, plan: { step: 'keep' }, asked };
  }

  const known = isRetired ? { ...record, waiting: [] } : record;
  let plan = runUnitPlan(known, input, test);
  while (plan.step === 'ask') {
    const { details } = plan;
    if (isRetired && details.ask.includes('kind'))
      return { input, plan: { step: 'retired' }, asked };
    if (!answer(values, input, details, asked, known, test)) break;
    plan = runUnitPlan(known, input, test);
  }
  if (isRetired && (plan.step === 'request' || record.sets.length === 0))
    return { input, plan: { step: 'retired' }, asked };
  if (plan.step === 'request' && values.note.trim() !== '') input.note = values.note.trim();
  return { input, plan, asked };
}

const NOTHING: RunUnitAnswerDetails = {
  ask: [],
  sets: [],
  places: [],
  incomplete: false,
  recorded: null,
};

/** Notes what is asked and adds the answers to `input`; false = one is missing. */
function answer(
  values: UnitFormValues,
  input: RunUnitInput,
  details: RunUnitAnswerDetails,
  asked: UnitResolution['asked'],
  record: RunUnitRecord,
  test: RunUnitTest,
): boolean {
  let complete = true;
  if (details.ask.includes('set')) {
    asked.set = details;
    const set = details.sets.find((s) => String(s.id) === values.fittingSetId);
    if (set) input.configurationId = set.id;
    else complete = false;
  }
  if (details.ask.includes('kind')) {
    asked.kind = details;
    if (values.kind === '') complete = false;
    else {
      input.kind = values.kind;
      input.wrongConfigurationId = values.kind === 'id_correction' ? details.recorded!.id : null;
    }
  }
  if (details.ask.includes('label')) {
    const isTested =
      !asked.kind && runUnitPlan(record, { ...input, label: 'final' }, test).step === 'link';
    asked.label = isTested ? 'tested' : 'new';
    const label = isTested ? values.testedLabel : values.newLabel;
    if (label === '') complete = false;
    else input.label = label;
  }
  return complete;
}

export const UNIT_MESSAGES = {
  class: 'Choose the class',
  choice: 'Choose the set that matches the unit',
  fits: 'Choose the set that fits, or type the missing ID',
  kind: 'Say what happened',
  label: 'Choose Develop or Final',
  differs: 'The chosen set does not have the IDs of the unit',
  retired:
    'This class is retired, so it gets no new set. Restore it first, or choose one of its sets.',
} as const;

/** What is missing before the unit can be saved, by field (English); nothing without a model. */
export function unitErrors(
  values: UnitFormValues,
  resolution: UnitResolution | null,
  record: RunUnitRecord | null,
): FlatErrors {
  if (values.modelId === null) return {};
  if (values.classId === null) return { classId: UNIT_MESSAGES.class };
  // The class is still being read; the caller waits for it.
  if (!resolution || !record) return {};
  const typing = isTyping(values, record);
  if (!typing && values.choice === null) return { choice: UNIT_MESSAGES.choice };
  if (typing) {
    if (placesNotRead(typedIds(values)).length === CATALOG_ID_PLACES.length)
      return { [IDS_ERROR_FIELD]: NO_ID_TYPED };
    const errors = schemaErrors(runUnitSchema, resolution.input);
    if (Object.keys(errors).length > 0) return errors;
  }
  const { plan } = resolution;
  if (plan.step === 'retired') return { retired: UNIT_MESSAGES.retired };
  if (plan.step === 'set_differs') return { choice: UNIT_MESSAGES.differs };
  if (plan.step !== 'ask') return {};
  const { ask } = plan.details;
  return {
    ...(ask.includes('set') && { set: UNIT_MESSAGES.fits }),
    ...(ask.includes('kind') && values.kind === '' && { kind: UNIT_MESSAGES.kind }),
    ...(ask.includes('label') &&
      (resolution.asked.label === 'tested' ? values.testedLabel : values.newLabel) === '' && {
        label: UNIT_MESSAGES.label,
      }),
  };
}

/** The set beside the fields: the one that differs, else the one the class uses. */
export const recordedSet = (
  record: RunUnitRecord,
  { asked }: Pick<UnitResolution, 'asked'>,
): CatalogUsedSetDTO | null => asked.kind?.recorded ?? record.current ?? record.sets[0] ?? null;

export const isRequest = (resolution: UnitResolution | null): boolean =>
  resolution?.plan.step === 'request';

/** The rows of the environment that TMT writes when this is saved, with their new values. */
export function changedRows(
  environment: readonly EnvEntryDTO[],
  unit: { envEntries: readonly RunUnitEnvEntry[] } | null,
  read: (CatalogIds & { classCode: string }) | null,
): EnvEntryDTO[] {
  const next = runUnitEnvironment(environment, unit?.envEntries ?? [], read);
  return next.changed.map((i) => next.environment[i]!);
}

/** The IDs as they would be saved: those of the chosen set, or as typed. */
export function readIds(resolution: UnitResolution, record: RunUnitRecord): CatalogIds {
  const { input } = resolution;
  if (placesNotRead(input).length < CATALOG_ID_PLACES.length) return input;
  return record.sets.find((set) => set.id === input.configurationId) ?? input;
}

/** True when closing would lose something. */
export const isUnitChanged = (values: UnitFormValues, first: UnitFormValues): boolean =>
  (Object.keys(first) as (keyof UnitFormValues)[]).some((key) =>
    CATALOG_ID_PLACES.includes(key as CatalogIdPlace)
      ? typedIds(values)[key as CatalogIdPlace] !== typedIds(first)[key as CatalogIdPlace]
      : values[key] !== first[key],
  );
