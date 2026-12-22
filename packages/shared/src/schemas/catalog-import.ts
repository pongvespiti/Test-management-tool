import { z } from 'zod';
import {
  CATALOG_LIMITS,
  MAX_CATALOG_HEADER_KEY,
  MAX_CATALOG_IMPORT_CELLS,
  MAX_CATALOG_IMPORT_COLUMNS,
  MAX_CATALOG_IMPORT_MODELS,
} from '../constants';
import { CATALOG_CONTROL_PATHS, CATALOG_SET_LABEL_VALUES } from '../enums';
import { catalogCodeKey } from '../logic/catalog/codes';
import type { CatalogWorkbookField } from '../logic/catalog/import/workbook';
import { catalogModelCodeSchema } from './catalog';
import { catalogReasonSchema, catalogRecordStartSchema } from './catalog-sets';
import { idSchema } from './common';

/** What to do with the IDs of the file; see `CatalogImportClassDTO.actions`. */
export const CATALOG_IMPORT_ID_ACTIONS = ['fill', 'keep', 'new_set', 'correct'] as const;
export type CatalogImportIdAction = (typeof CATALOG_IMPORT_ID_ACTIONS)[number];

/** Values typed in TMT that stay when the file has another one, unless the person takes that. */
export const CATALOG_IMPORT_KEPT_FIELDS = [
  'gen',
  'fitment',
  'remark',
  'remoteCode',
  'manualUrl',
] as const satisfies readonly CatalogWorkbookField[];
export type CatalogImportKeptField = (typeof CATALOG_IMPORT_KEPT_FIELDS)[number];

const headerKey = z.string().min(1).max(MAX_CATALOG_HEADER_KEY);

/** An unknown function column: a new function, another name of one that is there, or not read. */
const headerDecision = z.discriminatedUnion('action', [
  z.object({ headerKey, action: z.literal('add') }),
  z.object({ headerKey, action: z.literal('same_as'), functionId: idSchema }),
  z.object({ headerKey, action: z.literal('ignore') }),
]);

/** A model the file does not have: two models, or the same model with a new code. */
const missingDecision = z.discriminatedUnion('action', [
  z.object({ modelId: idSchema, action: z.literal('keep') }),
  z.object({ modelId: idSchema, action: z.literal('rename'), code: catalogModelCodeSchema }),
]);

/** The class the IDs belong to. */
const classChoice = {
  code: catalogModelCodeSchema,
  /** Omitted = the reference class there is; another one becomes the reference class. */
  size: z.number().int().min(CATALOG_LIMITS.minSize).max(CATALOG_LIMITS.maxSize).optional(),
  /** Adds the size to the list when it is not in it. */
  addSize: z.boolean().default(false),
};
/** Omitted = the label the preview suggests. */
const label = z.enum(CATALOG_SET_LABEL_VALUES).optional();

const idsDecision = z.discriminatedUnion('action', [
  z.object({ code: catalogModelCodeSchema, action: z.literal('leave_out') }),
  /** The first set of the class; its start is not known. */
  z.object({ ...classChoice, action: z.literal('fill'), label }),
  z.object({ ...classChoice, action: z.literal('keep') }),
  z.object({
    ...classChoice,
    action: z.literal('new_set'),
    label,
    validFrom: catalogRecordStartSchema,
  }),
  z.object({
    ...classChoice,
    action: z.literal('correct'),
    reason: catalogReasonSchema,
  }),
]);

/** "Set to not known": a value that stays because the cell is blank. */
const clearCell = z.object({
  code: catalogModelCodeSchema,
  functionId: idSchema,
  controlPath: z.enum(CATALOG_CONTROL_PATHS),
});

/** "Use the file value" of a value typed in TMT. */
const useFileField = z.object({
  code: catalogModelCodeSchema,
  field: z.enum(CATALOG_IMPORT_KEPT_FIELDS),
});

/** At most `max` rows, each about another thing. */
const listOf = <T extends z.ZodType>(row: T, max: number, key: (v: z.output<T>) => string) =>
  z
    .array(row)
    .max(max)
    .refine((v) => new Set(v.map(key)).size === v.length, { message: 'Something is decided twice' })
    .default([]);

/** The answers of the person. Every list may be left out. */
export const catalogImportDecisionsSchema = z.object({
  headers: listOf(headerDecision, MAX_CATALOG_IMPORT_COLUMNS, (v) => v.headerKey),
  missing: listOf(missingDecision, MAX_CATALOG_IMPORT_MODELS, (v) => String(v.modelId)),
  ids: listOf(idsDecision, MAX_CATALOG_IMPORT_MODELS, (v) => catalogCodeKey(v.code)),
  clearCells: listOf(clearCell, MAX_CATALOG_IMPORT_CELLS, (v) =>
    [catalogCodeKey(v.code), v.functionId, v.controlPath].join(':'),
  ),
  useFileFields: listOf(useFileField, MAX_CATALOG_IMPORT_CELLS, (v) =>
    [catalogCodeKey(v.code), v.field].join(':'),
  ),
});
export type CatalogImportDecisions = z.infer<typeof catalogImportDecisionsSchema>;
/** What the web may send: lists it has nothing for are left out. */
export type CatalogImportDecisionsInput = z.input<typeof catalogImportDecisionsSchema>;

/** The decisions as a text field of a multipart form. */
const decisionsText = z
  .string()
  .transform((text, ctx): unknown => {
    try {
      return JSON.parse(text);
    } catch {
      ctx.addIssue({ code: 'custom', message: 'The decisions are not valid JSON' });
      return z.NEVER;
    }
  })
  .pipe(catalogImportDecisionsSchema);

/** `POST /catalog/imports/preview`: the file and, once there are some, the decisions. */
export const catalogImportPreviewSchema = z.object({ decisions: decisionsText.prefault('{}') });
export type CatalogImportPreviewInput = z.output<typeof catalogImportPreviewSchema>;

/** `POST /catalog/imports`: the same file again. */
export const catalogImportConfirmSchema = z.object({
  fingerprint: z.string().min(1).max(200),
  decisions: decisionsText,
});
export type CatalogImportConfirmInput = z.output<typeof catalogImportConfirmSchema>;
