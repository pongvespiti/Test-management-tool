import { z } from 'zod';
import { CATALOG_APP_NOT_SET, CATALOG_LIMITS } from '../constants';
import { CATALOG_APP_STATUSES } from '../enums';
import { parseAppVersionName } from '../logic/catalog/app-versions';
import { latestCalendarDate } from '../logic/catalog/dates';
import { hasSavableCharacters } from '../logic/catalog/text';
import { idSchema } from './common';

/** Why a version name is refused; `{version}` is the version that a build name starts with. */
export const APP_VERSION_NAME_FORMAT = 'Use numbers with dots, for example 1.1.8';
export const APP_VERSION_NAME_BUILD =
  'This is the name of a build. Type the app version, {version}';

/**
 * A version name as it is stored: trimmed, without its leading `v`. No length check: a name that
 * passes is shorter than `maxVersionName`, and a longer build name must be told it is a build.
 */
export const appVersionNameSchema = z
  .string()
  .trim()
  .transform((text, ctx) => {
    const read = parseAppVersionName(text);
    if (read.ok) return read.name;
    const message =
      read.problem === 'build'
        ? APP_VERSION_NAME_BUILD.replace('{version}', read.version)
        : APP_VERSION_NAME_FORMAT;
    ctx.addIssue({ code: 'custom', message });
    return z.NEVER;
  });

const dateSchema = z.iso
  .date()
  .refine((v) => v >= CATALOG_LIMITS.minStartDate, { message: 'The date is too long ago' });

/** A release date; empty or null = not released. A date to come is the planned release. */
const releasedOnSchema = z
  .union([
    z.literal(''),
    dateSchema.refine((v) => v <= latestCalendarDate(new Date()), {
      message: 'The date cannot be in the future',
    }),
  ])
  .transform((v) => (v === '' ? null : v))
  .nullable();

const textSchema = (max: number) =>
  z.string().trim().max(max).refine(hasSavableCharacters, {
    message: 'The text has a character that cannot be saved',
  });

const noteSchema = textSchema(CATALOG_LIMITS.maxRemark)
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

/**
 * An empty reason is none; whether one is needed is a rule (`appSupportChange`,
 * `appVersionEditNeedsReason`), not the schema.
 */
const optionalReason = textSchema(CATALOG_LIMITS.maxReason)
  .transform((v) => (v === '' ? undefined : v))
  .optional();

/** `POST /app-versions`. */
export const createAppVersionSchema = z.object({
  name: appVersionNameSchema,
  targetOn: dateSchema,
  releasedOn: releasedOnSchema.default(null),
  note: noteSchema,
});
export type CreateAppVersionInput = z.infer<typeof createAppVersionSchema>;

/** `PATCH /app-versions/:id`; what is not sent stays. */
export const updateAppVersionSchema = z
  .object({
    name: appVersionNameSchema.optional(),
    targetOn: dateSchema.optional(),
    releasedOn: releasedOnSchema.optional(),
    note: noteSchema,
    updatedAt: z.iso.datetime(),
    reason: optionalReason,
  })
  .refine((v) => [v.name, v.targetOn, v.releasedOn, v.note].some((x) => x !== undefined), {
    message: 'Nothing to change',
  });
export type UpdateAppVersionInput = z.infer<typeof updateAppVersionSchema>;

const supportedModelSchema = z.object({
  modelId: idSchema,
  /** `updatedAt` of the app support the person saw; null = they saw Not set. */
  updatedAt: z.iso.datetime().nullable(),
});

/** `PUT /catalog/app-support`: one target for one model or many. */
export const setAppSupportSchema = z
  .object({
    models: z
      .array(supportedModelSchema)
      .min(1)
      .max(CATALOG_LIMITS.maxAppSupportModels)
      .refine((v) => new Set(v.map((m) => m.modelId)).size === v.length, {
        message: 'A model is chosen twice',
      }),
    status: z.enum([...CATALOG_APP_STATUSES, CATALOG_APP_NOT_SET]),
    versionId: idSchema.nullable().default(null),
    reason: optionalReason,
  })
  .superRefine(({ status, versionId }, ctx) => {
    const takesVersion = status === 'supported' || status === 'planned';
    if (takesVersion === (versionId !== null)) return;
    ctx.addIssue({
      code: 'custom',
      path: ['versionId'],
      message: takesVersion ? 'Choose a version' : 'A version goes only with Supported or Planned',
    });
  });
export type SetAppSupportInput = z.infer<typeof setAppSupportSchema>;
