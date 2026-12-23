import { z } from 'zod';
import {
  CATALOG_LIMITS,
  MAX_CATALOG_MERGE_CHOICES,
  MAX_CATALOG_BULK_SPEC_CHANGES,
  MAX_CATALOG_SPEC_CHANGES,
  MAX_CATALOG_VALUE_FILTERS_TEXT,
} from '../constants';
import { CATALOG_CONTROL_PATHS, CATALOG_FUNCTION_MOVES, CATALOG_SPEC_VALUES } from '../enums';
import { normalizeCatalogName } from '../logic/catalog/functions';
import { readCatalogValueFilters, readCatalogValueSort } from '../logic/catalog/matrix-view';
import { csvList, idSchema } from './common';

/** A name in its stored form; the length is that of the stored form. */
const line = (max: number) => z.string().transform(normalizeCatalogName).pipe(z.string().max(max));
const requiredName = (max: number) =>
  z.string().transform(normalizeCatalogName).pipe(z.string().min(1).max(max));

/** Empty = no Thai name. */
const nameThSchema = line(CATALOG_LIMITS.maxFunctionName)
  .transform((v) => (v === '' ? null : v))
  .nullable();

/** `POST /catalog/functions`; a group that is not there yet is made. */
export const createCatalogFunctionSchema = z.object({
  groupName: requiredName(CATALOG_LIMITS.maxFunctionGroup),
  name: requiredName(CATALOG_LIMITS.maxFunctionName),
  nameTh: nameThSchema.default(null),
});
export type CreateCatalogFunctionInput = z.infer<typeof createCatalogFunctionSchema>;

/** `PATCH /catalog/functions/:id`: names, or one step up or down inside the group. */
export const updateCatalogFunctionSchema = z
  .object({
    name: requiredName(CATALOG_LIMITS.maxFunctionName).optional(),
    nameTh: nameThSchema.optional(),
    move: z.enum(CATALOG_FUNCTION_MOVES).optional(),
    updatedAt: z.iso.datetime(),
  })
  .refine((v) => v.name !== undefined || v.nameTh !== undefined || v.move !== undefined, {
    message: 'Nothing to change',
  });
export type UpdateCatalogFunctionInput = z.infer<typeof updateCatalogFunctionSchema>;

const controlPath = z.enum(CATALOG_CONTROL_PATHS);
const specValue = z.enum(CATALOG_SPEC_VALUES);

const unique = <T>(rows: readonly T[], key: (row: T) => string) =>
  new Set(rows.map(key)).size === rows.length;

/** `GET /catalog/functions/:id/merge-preview?from=`: the duplicate. */
export const catalogMergePreviewQuerySchema = z.object({ from: idSchema });
export type CatalogMergePreviewQuery = z.infer<typeof catalogMergePreviewQuerySchema>;

/** `POST /catalog/functions/:id/merge`; `value` is the one of the two values to keep. */
export const mergeCatalogFunctionSchema = z.object({
  fromId: idSchema,
  choices: z
    .array(z.object({ modelId: idSchema, controlPath, value: specValue }))
    .max(MAX_CATALOG_MERGE_CHOICES)
    .refine((v) => unique(v, (c) => `${c.modelId}:${c.controlPath}`), {
      message: 'A value is chosen twice',
    })
    .default([]),
});
export type MergeCatalogFunctionInput = z.infer<typeof mergeCatalogFunctionSchema>;

/** `PUT /catalog/models/:id/specs`; `seen` is the value the person saw (`unknown` = none). */
export const updateCatalogSpecsSchema = z.object({
  changes: z
    .array(z.object({ functionId: idSchema, controlPath, value: specValue, seen: specValue }))
    .min(1, 'Nothing to change')
    .max(MAX_CATALOG_SPEC_CHANGES)
    .refine((v) => unique(v, (c) => `${c.functionId}:${c.controlPath}`), {
      message: 'A cell is changed twice',
    }),
});
export type UpdateCatalogSpecsInput = z.infer<typeof updateCatalogSpecsSchema>;

/**
 * `PUT /catalog/specs`: the spec of several models in one save. All cells or none; `seen` is the
 * value the person saw (`unknown` = none). `reason` goes into the history of every changed model.
 */
export const updateCatalogBulkSpecsSchema = z.object({
  changes: z
    .array(
      z.object({
        modelId: idSchema,
        functionId: idSchema,
        controlPath,
        value: specValue,
        seen: specValue,
      }),
    )
    .min(1, 'Nothing to change')
    .max(MAX_CATALOG_BULK_SPEC_CHANGES)
    .refine((v) => unique(v, (c) => `${c.modelId}:${c.functionId}:${c.controlPath}`), {
      message: 'A cell is changed twice',
    }),
  reason: z.string().trim().max(CATALOG_LIMITS.maxReason).default(''),
});
export type UpdateCatalogBulkSpecsInput = z.infer<typeof updateCatalogBulkSpecsSchema>;

const searchText = (max: number) => z.string().trim().max(max).default('');

/**
 * `GET /catalog/function-matrix/export.xlsx`: the filters of the screen. `values` and `sort` are in
 * the text form of the address (`readCatalogValueFilters`, `readCatalogValueSort`); like there,
 * parts that make no sense are left out.
 */
export const catalogMatrixExportQuerySchema = z.object({
  /** Model code or class code. */
  q: searchText(CATALOG_LIMITS.maxSearch),
  markets: csvList(z.string().max(CATALOG_LIMITS.maxMarketCode))
    .pipe(z.array(z.string()).max(CATALOG_LIMITS.maxMarkets))
    .default([]),
  /** Part of an SW or EEPROM ID in use now. */
  ids: searchText(CATALOG_LIMITS.maxUnitId),
  /** Function group; one that is not there means all of them. */
  group: searchText(CATALOG_LIMITS.maxFunctionGroup),
  /** Function name, English or Thai. */
  fq: searchText(CATALOG_LIMITS.maxSearch),
  values: searchText(MAX_CATALOG_VALUE_FILTERS_TEXT).transform(readCatalogValueFilters),
  /** Models in the order of one function's values; without it by code. */
  sort: searchText(CATALOG_LIMITS.maxSearch).transform(readCatalogValueSort),
  /** The sheet that opens first; the file has one for every control path. */
  path: controlPath.default('app'),
});
export type CatalogMatrixExportQuery = z.infer<typeof catalogMatrixExportQuerySchema>;
