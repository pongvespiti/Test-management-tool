import { z } from 'zod';
import { CATALOG_LIMITS, MAX_CATALOG_CORRECTION_CLASSES } from '../constants';
import { CATALOG_ID_PLACES, CATALOG_SET_LABEL_VALUES } from '../enums';
import { latestCalendarDate } from '../logic/catalog/dates';
import { hasCatalogIdCharacters, isCatalogId, normalizeCatalogId } from '../logic/catalog/ids';
import { hasSavableCharacters } from '../logic/catalog/text';
import type { CatalogIds } from '../dto';
import { idSchema, requiredLine } from './common';

/** An SW or EEPROM ID in its stored form; empty = not recorded. */
export const catalogIdSchema = z
  .string()
  .refine(hasCatalogIdCharacters, {
    message: 'Use letters, digits, spaces and - _ . /',
    abort: true,
  })
  // A lone "-" is typed for "none".
  .refine(isCatalogId, { message: 'Leave it empty when the ID is not known' })
  .transform(normalizeCatalogId)
  .pipe(z.string().max(CATALOG_LIMITS.maxUnitId));

export const catalogIdFields = {
  swIndoor: catalogIdSchema,
  swOutdoor: catalogIdSchema,
  eepromIndoor: catalogIdSchema,
  eepromOutdoor: catalogIdSchema,
};

export const hasAnyCatalogId = (v: CatalogIds) =>
  CATALOG_ID_PLACES.some((place) => v[place] !== '');
export const NO_CATALOG_ID = { message: 'Type at least one ID', path: [CATALOG_ID_PLACES[0]] };

export const catalogLabelSchema = z.enum(CATALOG_SET_LABEL_VALUES);

/** Calendar date; null = start not known. */
const startSchema = z.iso
  .date()
  .refine((v) => v >= CATALOG_LIMITS.minStartDate, { message: 'The date is too long ago' })
  .nullable();

/** Start of a new set: not before the earliest date, and not in the future anywhere on earth. */
export const catalogRecordStartSchema = startSchema.refine(
  (v) => v === null || v <= latestCalendarDate(new Date()),
  { message: 'The date cannot be in the future' },
);

/** `POST /catalog/classes/:id/configurations`: the first set of a class, or a new one. */
export const recordCatalogSetSchema = z
  .object({
    ...catalogIdFields,
    label: catalogLabelSchema,
    validFrom: catalogRecordStartSchema,
    /** The current period the person saw; null = none. */
    currentPeriodId: idSchema.nullable(),
  })
  .refine(hasAnyCatalogId, NO_CATALOG_ID);
export type RecordCatalogSetInput = z.infer<typeof recordCatalogSetSchema>;

/** A required text, trimmed, without characters that the database refuses. */
export const catalogTextSchema = (max: number) =>
  requiredLine(max).refine(hasSavableCharacters, {
    message: 'The text has a character that cannot be saved',
  });

/** Why a set, its label or its change points are changed. */
export const catalogReasonSchema = catalogTextSchema(CATALOG_LIMITS.maxReason);

/** `POST /catalog/configurations/:id/correct`: what the wrong set should have been. */
export const correctCatalogSetSchema = z
  .object({
    ...catalogIdFields,
    classIds: z
      .array(idSchema)
      .min(1, 'Choose at least one class')
      .max(MAX_CATALOG_CORRECTION_CLASSES)
      .refine((v) => new Set(v).size === v.length, { message: 'A class is chosen twice' }),
    reason: catalogReasonSchema,
    /** Accepts the label of the right set when it is not the label of the wrong one. */
    label: catalogLabelSchema.optional(),
    /** The right start of one period of a chosen class that has this set. */
    period: z.object({ id: idSchema, validFrom: startSchema }).optional(),
  })
  .refine(hasAnyCatalogId, NO_CATALOG_ID);
export type CorrectCatalogSetInput = z.infer<typeof correctCatalogSetSchema>;
