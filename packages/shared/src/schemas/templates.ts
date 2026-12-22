import { z } from 'zod';
import { MAX_ID } from '../constants';
import { idSchema, optionalLine, optionalText, queryBool, requiredLine } from './common';

/** Multipart text fields sent with a template upload. */
export const templateFieldsSchema = z.object({
  name: requiredLine(200),
  description: optionalText(2000),
  suiteId: z
    .union([idSchema, z.literal('')])
    .transform((v) => (v === '' ? null : v))
    .nullable()
    .optional(),
  /** Sheet cloned once per run (renamed to the run code). Empty → no per-run sheet. */
  runSheet: optionalLine(100),
  isDefault: queryBool.default(false),
});
export type TemplateFieldsInput = z.infer<typeof templateFieldsSchema>;

export const updateTemplateSchema = z.object({
  name: requiredLine(200).optional(),
  description: optionalText(2000),
  suiteId: idSchema.nullable().optional(),
  runSheet: optionalLine(100),
  isDefault: z.boolean().optional(),
});
export type UpdateTemplateInput = z.infer<typeof updateTemplateSchema>;

export const exportQuerySchema = z.object({
  /** 0 or omitted = plan's template, else project default, else built-in. */
  templateId: z.coerce.number().int().min(0).max(MAX_ID).optional(),
  /** Only the runs of this topic or sub-topic (one report per sub-topic, a sheet per run). */
  topic: z.string().trim().min(1).max(200).optional(),
  /** Only this test run (one report per run). */
  runId: idSchema.optional(),
});
export type ExportQuery = z.infer<typeof exportQuerySchema>;

/** Test plan form: `templateId` 0/omitted = built-in layout, else that template. */
export const testPlanExportQuerySchema = z.object({
  templateId: z.coerce.number().int().min(0).max(MAX_ID).optional(),
  /** Leave the Approve / Check / Make boxes empty, to sign by hand. */
  blank: queryBool.optional(),
});

export const lookupUsersQuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
});

export const listAttachmentsQuerySchema = z.object({
  entityType: z.enum([
    'run_case',
    'defect',
    'test_case',
    'plan',
    'comment',
    'plan_row_env',
    'plan_row_device',
  ]),
  entityId: idSchema,
});
export type AttachmentTargetInput = z.infer<typeof listAttachmentsQuerySchema>;

/** Upload fields: the target plus, for run cases, the step (0-based) the file belongs to. */
export const attachmentFieldsSchema = listAttachmentsQuerySchema.extend({
  stepIndex: z.coerce.number().int().min(0).max(MAX_ID).optional(),
});
export type AttachmentFieldsInput = z.infer<typeof attachmentFieldsSchema>;

export const activityQuerySchema = z.object({
  entityType: z.string().max(40).optional(),
  entityId: idSchema.optional(),
  limit: z.coerce.number().int().min(1).max(500).default(100),
});
