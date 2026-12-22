import { z } from 'zod';
import { CATALOG_LIMITS } from '../constants';
import { CATALOG_ENTITY_TYPES, CATALOG_FITMENTS, CATALOG_MARKET_STATUSES } from '../enums';
import { isCatalogModelCode, normalizeCatalogCode } from '../logic/catalog/codes';
import { isCatalogManualUrl } from '../logic/catalog/manual-url';
import {
  hasDuplicateMarkets,
  isMarketCode,
  normalizeMarketCode,
  normalizeMarkets,
} from '../logic/catalog/markets';
import { idSchema, optionalLine, requiredLine } from './common';

export const catalogModelCodeSchema = z
  .string()
  .trim()
  .max(CATALOG_LIMITS.maxModelCode)
  .refine(isCatalogModelCode, {
    message: 'Use letters, digits, - and /, with ** once in the place of the size',
  })
  .transform(normalizeCatalogCode);

export const catalogMarketCodeSchema = z
  .string()
  .refine(isMarketCode, {
    message: `Use ${CATALOG_LIMITS.minMarketCode} to ${CATALOG_LIMITS.maxMarketCode} letters or digits`,
  })
  .transform(normalizeMarketCode);

const marketsSchema = z
  .array(catalogMarketCodeSchema)
  .min(1, 'Choose at least one market')
  .max(CATALOG_LIMITS.maxMarkets)
  .refine((v) => !hasDuplicateMarkets(v), { message: 'A market is listed twice' })
  .transform(normalizeMarkets);

const marketStatusSchema = z.enum(CATALOG_MARKET_STATUSES);

/** Empty = no link. */
const manualUrlSchema = z
  .string()
  .trim()
  .max(CATALOG_LIMITS.maxManualUrl)
  .refine((v) => v === '' || isCatalogManualUrl(v), {
    message: 'Use a link that starts with http:// or https://',
  })
  .transform((v) => (v === '' ? null : v))
  .nullable()
  .optional();

const modelFields = {
  code: catalogModelCodeSchema,
  markets: marketsSchema,
  marketStatus: marketStatusSchema,
  gen: requiredLine(CATALOG_LIMITS.maxGen),
  remark: optionalLine(CATALOG_LIMITS.maxRemark),
  fitment: z.enum(CATALOG_FITMENTS).optional(),
  remoteCode: optionalLine(CATALOG_LIMITS.maxRemoteCode),
  manualUrl: manualUrlSchema,
};

export const createCatalogModelSchema = z.object({
  ...modelFields,
  /** Sizes to make classes of; may be empty. */
  sizeIds: z
    .array(idSchema)
    .refine((v) => new Set(v).size === v.length, { message: 'A class is chosen twice' })
    .default([]),
});
export type CreateCatalogModelInput = z.infer<typeof createCatalogModelSchema>;

/** `updatedAt` of the record the person edited; an older one than the stored gets 409. */
const updatedAt = z.iso.datetime();

/** True when something besides `updatedAt` was sent. */
const hasChange = (v: object) =>
  Object.entries(v).some(([key, value]) => key !== 'updatedAt' && value !== undefined);

export const updateCatalogModelSchema = z
  .object(modelFields)
  .partial()
  .extend({ updatedAt })
  .refine(hasChange, { message: 'Nothing to change' });
export type UpdateCatalogModelInput = z.infer<typeof updateCatalogModelSchema>;

export const createCatalogSizeSchema = z.object({
  size: z.number().int().min(CATALOG_LIMITS.minSize).max(CATALOG_LIMITS.maxSize),
});
export type CreateCatalogSizeInput = z.infer<typeof createCatalogSizeSchema>;

/** `marketStatus` null = as the model. */
export const createCatalogClassSchema = z.object({
  sizeId: idSchema,
  marketStatus: marketStatusSchema.nullable().default(null),
});
export type CreateCatalogClassInput = z.infer<typeof createCatalogClassSchema>;

export const updateCatalogClassSchema = z
  .object({
    marketStatus: marketStatusSchema.nullable().optional(),
    /** True: the reference class of the model, instead of the one there is. False: not any more. */
    isReference: z.boolean().optional(),
    updatedAt,
  })
  .refine(hasChange, { message: 'Nothing to change' });
export type UpdateCatalogClassInput = z.infer<typeof updateCatalogClassSchema>;

/** Each filter also works alone. */
export const catalogHistoryQuerySchema = z.object({
  modelId: idSchema.optional(),
  entityType: z.enum(CATALOG_ENTITY_TYPES).optional(),
  entityId: idSchema.optional(),
});
export type CatalogHistoryQuery = z.infer<typeof catalogHistoryQuerySchema>;
