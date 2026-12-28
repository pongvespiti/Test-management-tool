import { z } from 'zod';
import { CATALOG_LIMITS, MAX_CATALOG_SERVER_CHANGES } from '../constants';
import { normalizeCatalogName } from '../logic/catalog/functions';
import { isMarketCode, normalizeMarketCode } from '../logic/catalog/markets';
import { hasSavableCharacters } from '../logic/catalog/text';
import { idSchema } from './common';

const SAVABLE = { message: 'The text has a character that cannot be saved' };

/** A name in its stored form; the length is that of the stored form. */
const nameLine = z
  .string()
  .transform(normalizeCatalogName)
  .pipe(z.string().max(CATALOG_LIMITS.maxFunctionName).refine(hasSavableCharacters, SAVABLE));
const nameSchema = nameLine.pipe(z.string().min(1));
/** Empty = no Thai name. */
const nameThSchema = nameLine.transform((v) => (v === '' ? null : v)).nullable();

/** Always optional; an empty one is none. */
const reasonSchema = z
  .string()
  .trim()
  .max(CATALOG_LIMITS.maxReason)
  .refine(hasSavableCharacters, SAVABLE)
  .transform((v) => (v === '' ? undefined : v))
  .optional();

/** `POST /catalog/server-features`. */
export const createServerFeatureSchema = z.object({
  name: nameSchema,
  nameTh: nameThSchema.default(null),
});
export type CreateServerFeatureInput = z.infer<typeof createServerFeatureSchema>;

/** `PATCH /catalog/server-features/:id`; what is not sent stays. */
export const updateServerFeatureSchema = z
  .object({
    name: nameSchema.optional(),
    nameTh: nameThSchema.optional(),
    updatedAt: z.iso.datetime(),
  })
  .refine((v) => v.name !== undefined || v.nameTh !== undefined, { message: 'Nothing to change' });
export type UpdateServerFeatureInput = z.infer<typeof updateServerFeatureSchema>;

/** `POST /catalog/server-features/:id/retire`; it may come without a body. */
export const retireServerFeatureSchema = z.object({ reason: reasonSchema }).default({});
export type RetireServerFeatureInput = z.infer<typeof retireServerFeatureSchema>;

const valueSchema = z.discriminatedUnion('state', [
  /** `fromVersionId` null = in every version; it must be sent, nothing is preselected. */
  z.object({ state: z.literal('on'), fromVersionId: idSchema.nullable() }),
  z.object({ state: z.literal('off') }),
  /** Back to Not recorded; of one market: it follows the value for all markets again. */
  z.object({ state: z.literal('clear') }),
]);
export type ServerValueInput = z.infer<typeof valueSchema>;

const changeSchema = z.object({
  classId: idSchema,
  featureId: idSchema,
  /** '' = all markets. */
  market: z
    .string()
    .transform(normalizeMarketCode)
    .refine((v) => v === '' || isMarketCode(v), { message: 'This is no market code' }),
  /** `updatedAt` of the value the person saw; null = they saw Not recorded. */
  updatedAt: z.iso.datetime().nullable(),
  value: valueSchema,
});
export type ServerChangeInput = z.infer<typeof changeSchema>;

/** `PUT /catalog/server-enablements`: all or nothing. */
export const saveServerValuesSchema = z.object({
  changes: z
    .array(changeSchema)
    .min(1)
    .max(MAX_CATALOG_SERVER_CHANGES)
    .refine(
      (rows) =>
        new Set(rows.map((c) => `${c.classId}:${c.featureId}:${c.market}`)).size === rows.length,
      { message: 'A value is changed twice' },
    ),
  reason: reasonSchema,
});
export type SaveServerValuesInput = z.infer<typeof saveServerValuesSchema>;
