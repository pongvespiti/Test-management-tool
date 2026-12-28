import {
  changedIds,
  createCatalogProposalSchema,
  fillNotRead,
  placesNotRead,
  type CatalogClassDTO,
  type CatalogIdPlace,
  type CatalogProposalKind,
  type CreateCatalogProposalInput,
  type RunDTO,
} from '@tmt/shared';
import { schemaErrors, type FlatErrors } from '@/lib/form-errors';
import { translateNow } from '@/lib/i18n';
import {
  correctFormValues,
  correctionOnTop,
  IDS_ERROR_FIELD,
  NO_ID_TYPED,
  recordFormValues,
  SAME_SET,
  typedIds,
  type SetFormValues,
} from '../set-form-model';
import { currentPeriodOf } from '../set-text';
import type { UsedSet } from '../used-set';

/** What a tester asks for: opened from the menu of a class or of one of its previous sets. */
export interface ProposeTarget {
  cls: CatalogClassDTO;
  kind: CatalogProposalKind;
  /** The period to correct; for a new set the current one, null without a set. */
  period: UsedSet | null;
  /** Opened from the page of this run, so it is not asked for. */
  run?: ChosenRun;
}

export type ChosenRun = Pick<RunDTO, 'id' | 'code' | 'testedDate' | 'planDocNo'>;

/**
 * What the person typed, beside the newest record (`fresh`, null = the class has no set) after a
 * refused save. A form that started with the recorded IDs takes over those nobody touched: else it
 * would ask to undo what somebody just corrected. IDs typed into empty fields are those of the unit.
 */
export function proposalOnTop(
  values: ProposeFormValues,
  { cls, kind }: ProposeTarget,
  fresh: UsedSet | null,
): ProposeFormValues {
  const wasFilled = kind === 'id_correction';
  return {
    ...values,
    ...(fresh && wasFilled ? correctionOnTop(values, fresh) : { base: fresh }),
    ...(!fresh && { kind: 'new_configuration' as const }),
    currentPeriodId: currentPeriodOf(cls)?.id ?? null,
  };
}

/** The fields of the set dialogs; `reason` is the note, `base` the recorded set beside them. */
export interface ProposeFormValues extends SetFormValues {
  kind: CatalogProposalKind;
  run: ChosenRun | null;
  /** The period the class used when the person looked; null = none. */
  currentPeriodId: number | null;
}

export const proposeFormValues = ({
  cls,
  kind,
  period,
  run,
}: ProposeTarget): ProposeFormValues => ({
  ...(kind === 'id_correction' && period ? correctFormValues(period) : recordFormValues(period)),
  reason: '',
  label: '',
  kind,
  run: run ?? null,
  currentPeriodId: currentPeriodOf(cls)?.id ?? null,
});

/**
 * The IDs that were read and are not as recorded. An empty one was not read, so it is never a
 * difference.
 */
export function placesDifferent({ base, ...values }: SetFormValues): CatalogIdPlace[] {
  if (!base) return [];
  const read = typedIds(values);
  return changedIds(base.set, fillNotRead(read, base.set, placesNotRead(read)));
}

/** The record has no ID where the unit shows one, and is right otherwise. */
export function isIncomplete(values: SetFormValues): boolean {
  const places = placesDifferent(values);
  return places.length > 0 && places.every((place) => values.base?.set[place] === '');
}

/**
 * Both answers only for the set the class uses now: a previous set can only be wrong, and a
 * retired class gets no new set.
 */
export const kindsFor = (
  { cls, period }: ProposeTarget,
  modelRetired: boolean,
): CatalogProposalKind[] => {
  if (!period) return ['new_configuration'];
  return period.id === null || period.validTo !== null || cls.retiredAt !== null || modelRetired
    ? ['id_correction']
    : ['new_configuration', 'id_correction'];
};

const raw = (values: ProposeFormValues, classId: number) => {
  const { base, kind, label, run, reason, currentPeriodId } = values;
  const isCorrection = kind === 'id_correction';
  return {
    ...typedIds(values),
    kind,
    classId,
    wrongConfigurationId: isCorrection ? (base?.set.id ?? null) : null,
    // A correction keeps the label of the record.
    label: (isCorrection ? base?.set.label : label) || undefined,
    runId: run?.id,
    note: reason,
    currentPeriodId,
  };
};

const fieldOf = (path: string) => (path === 'runId' ? 'run' : path === 'note' ? 'reason' : path);

export const sameAsRecorded = () => translateNow('These are the recorded IDs');

export function proposeErrors(values: ProposeFormValues, classId: number): FlatErrors {
  const errors = schemaErrors(createCatalogProposalSchema, raw(values, classId), fieldOf);
  if (placesNotRead(typedIds(values)).length === 4) errors[IDS_ERROR_FIELD] ??= NO_ID_TYPED;
  else if (values.base && placesDifferent(values).length === 0)
    errors[IDS_ERROR_FIELD] ??= values.kind === 'id_correction' ? sameAsRecorded() : SAME_SET;
  if (!values.run) errors.run = translateNow('Choose the run');
  if (values.reason.trim() === '') errors.reason = translateNow('Type a note');
  return errors;
}

export const proposeBody = (
  values: ProposeFormValues,
  classId: number,
): CreateCatalogProposalInput => createCatalogProposalSchema.parse(raw(values, classId));

/** True when closing would lose something. */
export function isProposeTyped(values: ProposeFormValues, target: ProposeTarget): boolean {
  const first = proposeFormValues(target);
  return (
    JSON.stringify(typedIds(values)) !== JSON.stringify(typedIds(first)) ||
    values.kind !== first.kind ||
    values.label !== first.label ||
    values.run?.id !== first.run?.id ||
    values.reason.trim() !== ''
  );
}
