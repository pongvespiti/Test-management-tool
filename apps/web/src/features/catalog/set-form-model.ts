import {
  CATALOG_ID_PLACES,
  changedIds,
  correctCatalogSetSchema,
  normalizeCatalogId,
  recordCatalogSetSchema,
  shiftCalendarDate,
  type CatalogClassDTO,
  type CatalogIdPlace,
  type CatalogIds,
  type CatalogPeriodDTO,
  type CatalogSetLabel,
  type CorrectCatalogSetInput,
  type RecordCatalogSetInput,
} from '@tmt/shared';
import { toDateOnly } from '@/components/common/date-input';
import { schemaErrors, type FlatErrors } from '@/lib/form-errors';
import { usedSetOf, type UsedSet } from './used-set';

/** Values of the dialogs "Record IDs", "Add new set" and "Correct an ID". */
export interface SetFormValues extends CatalogIds {
  /** '' = not chosen (a correction has no choice here). */
  label: CatalogSetLabel | '';
  /** `YYYY-MM-DD`; null = nothing picked, which is not the same as `startUnknown`. */
  start: string | null;
  startUnknown: boolean;
  /** Of a correction. */
  reason: string;
  /** Of a correction: the other classes whose record is wrong too. */
  otherClassIds: number[];
  /**
   * What the person saw when the values were typed: the current period for a new set (null = no
   * set), the period to put right for a correction. Its id tells the server whether it still holds.
   */
  base: UsedSet | null;
}

const NO_IDS: CatalogIds = { swIndoor: '', swOutdoor: '', eepromIndoor: '', eepromOutdoor: '' };

export const recordFormValues = (current: UsedSet | null): SetFormValues => ({
  ...NO_IDS,
  label: '',
  start: null,
  startUnknown: false,
  reason: '',
  otherClassIds: [],
  base: current,
});

export const correctFormValues = (period: UsedSet): SetFormValues => ({
  ...typedIds(period.set),
  label: '',
  start: period.validFrom,
  startUnknown: period.validFrom === null,
  reason: '',
  otherClassIds: [],
  base: period,
});

/** The typed IDs as the server stores and compares them. */
export const typedIds = (values: CatalogIds): CatalogIds =>
  Object.fromEntries(
    CATALOG_ID_PLACES.map((place) => [place, normalizeCatalogId(values[place])]),
  ) as CatalogIds;

/** Two texts with the same key are the same four IDs. */
export const idsKey = (values: CatalogIds): string =>
  JSON.stringify(CATALOG_ID_PLACES.map((place) => normalizeCatalogId(values[place])));

/** The IDs that are not as recorded; none without a record. */
export const placesChanged = ({ base, ...values }: SetFormValues): CatalogIdPlace[] =>
  base ? changedIds(base.set, typedIds(values)) : [];

const chosenStart = ({ start, startUnknown }: SetFormValues) => (startUnknown ? null : start);
const startChanged = (values: SetFormValues) => chosenStart(values) !== values.base?.validFrom;

/** Errors of the date go to the field `start`. */
const fieldOf = (path: string) =>
  path === 'validFrom' || path.startsWith('period') ? 'start' : path;

export const START_MISSING = 'Choose the start date';
export const START_MISSING_OR_UNKNOWN = 'Choose the start date, or tick “Start not known”';

/** Only the first set of a class may have a start that is not known. */
export function recordFormErrors(values: SetFormValues): FlatErrors {
  const errors = schemaErrors(recordCatalogSetSchema, rawRecord(values), fieldOf);
  // The schema says this too, but only once the label is chosen.
  if (idsKey(values) === idsKey(NO_IDS)) errors[IDS_ERROR_FIELD] ??= NO_ID_TYPED;
  if (values.base && chosenStart(values) === null) errors.start = START_MISSING;
  else if (!values.start && !values.startUnknown) errors.start = START_MISSING_OR_UNKNOWN;
  if (values.base && placesChanged(values).length === 0) errors[IDS_ERROR_FIELD] ??= SAME_SET;
  return errors;
}

/**
 * The field that shows the errors about all four IDs (the three below). The other IDs and the start
 * check it again when they change, so the message goes as soon as it no longer holds.
 */
export const IDS_ERROR_FIELD = 'swIndoor' satisfies CatalogIdPlace;

export const NO_ID_TYPED = 'Type at least one ID';
export const SAME_SET = 'The class uses these four IDs already';
export const NOTHING_TO_CORRECT = 'Change an ID or the start date first';

export function correctFormErrors(values: SetFormValues, classId: number): FlatErrors {
  const errors = schemaErrors(correctCatalogSetSchema, rawCorrection(values, classId), fieldOf);
  if (!values.start && !values.startUnknown) errors.start = START_MISSING;
  if (placesChanged(values).length === 0 && !startChanged(values))
    errors[IDS_ERROR_FIELD] ??= NOTHING_TO_CORRECT;
  return errors;
}

const idsOf = ({
  swIndoor,
  swOutdoor,
  eepromIndoor,
  eepromOutdoor,
}: SetFormValues): CatalogIds => ({
  swIndoor,
  swOutdoor,
  eepromIndoor,
  eepromOutdoor,
});

const rawRecord = (values: SetFormValues) => ({
  ...idsOf(values),
  label: values.label || undefined,
  validFrom: chosenStart(values),
  currentPeriodId: values.base?.id ?? null,
});

function rawCorrection(values: SetFormValues, classId: number, label?: CatalogSetLabel) {
  // Other classes are about the IDs only: a start belongs to one class.
  const others = placesChanged(values).length > 0 ? values.otherClassIds : [];
  return {
    ...idsOf(values),
    classIds: [classId, ...others],
    reason: values.reason,
    label,
    period:
      values.base && values.base.id !== null && startChanged(values)
        ? { id: values.base.id, validFrom: chosenStart(values) }
        : undefined,
  };
}

/** Body of "record" as the server stores it. Checked before with `recordFormErrors`. */
export const recordBody = (values: SetFormValues): RecordCatalogSetInput =>
  recordCatalogSetSchema.parse(rawRecord(values));

/** Body of "correct" for the class `classId`; `label` = a label the person was told about. */
export const correctBody = (
  values: SetFormValues,
  classId: number,
  label?: CatalogSetLabel,
): CorrectCatalogSetInput => correctCatalogSetSchema.parse(rawCorrection(values, classId, label));

/** The day it is where the person sits. */
export const todayHere = (): string => toDateOnly(new Date())!;

export interface StartRange {
  min: string;
  max: string;
}

/** Starts to choose from for a new set: from the start of the current one (same day replaces it). */
export const recordStartRange = (
  current: UsedSet | null,
  minStart: string,
  today: string,
): StartRange => ({ min: current?.validFrom ?? minStart, max: today });

/** The period that ends where `period` starts. */
export const periodBefore = (cls: CatalogClassDTO, period: UsedSet): CatalogPeriodDTO | null =>
  cls.periods[cls.periods.findIndex((p) => p.id === period.id) + 1] ?? null;

/** Starts to choose from when a period is put right: between its neighbours. */
export function correctStartRange(
  cls: CatalogClassDTO,
  period: UsedSet,
  minStart: string,
  today: string,
): StartRange {
  const before = periodBefore(cls, period);
  const last = period.validTo && shiftCalendarDate(period.validTo, -1);
  return {
    min: before?.validFrom ? shiftCalendarDate(before.validFrom, 1) : minStart,
    max: last && last < today ? last : today,
  };
}

/** The period of `fresh` that stands for `base` after somebody else's change; null = it is gone. */
export const samePeriodIn = (fresh: CatalogClassDTO, base: UsedSet): UsedSet | null =>
  // Without a period there is no start to find it by, only the set.
  base.id === null
    ? usedSetOf(fresh, base.set.id)
    : (fresh.periods.find((p) => p.id === base.id) ??
      fresh.periods.find((p) => p.validFrom === base.validFrom) ??
      fresh.periods.find((p) => p.set.id === base.set.id) ??
      null);

/** The person's own corrections on top of the newest record ("Apply mine again"). */
export function correctionOnTop(values: SetFormValues, fresh: UsedSet): SetFormValues {
  const typed = typedIds(values);
  const mine = Object.fromEntries(placesChanged(values).map((place) => [place, typed[place]]));
  const start = startChanged(values)
    ? { start: values.start, startUnknown: values.startUnknown }
    : { start: fresh.validFrom, startUnknown: fresh.validFrom === null };
  return { ...values, ...typedIds(fresh.set), ...mine, ...start, base: fresh };
}
