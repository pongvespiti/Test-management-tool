import { z } from 'zod';
import { MATRIX_GROUP_BY } from '../enums';
import { idSchema, requiredLine } from './common';

/** Query of the topic summary report (one topic of one plan). */
export const topicSummaryQuerySchema = z.object({
  /** Topic or suite name; omitted = the first topic of the plan. */
  topic: requiredLine(200).optional(),
  /** Where the function columns come from (summary group of the cases, section or case type). */
  columns: z.enum(MATRIX_GROUP_BY).default('summary'),
  /** Environment list that splits each suite into groups (e.g. "Test group"); empty = by suite only. */
  groupBy: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => (v ? v : null)),
  /** Plan of an earlier step whose results of the same topic are added for reference. */
  refPlanId: idSchema.optional(),
});
export type TopicSummaryQuery = z.infer<typeof topicSummaryQuerySchema>;

const noteText = z.string().max(4000).default('');

/** Texts of the report; saved for this plan and offered to the next plan of the same topic. */
export const topicNotesSchema = z.object({
  topic: requiredLine(200),
  /** Document number of this topic's test report (e.g. 26TR-TEAM-11-047); listed in the test plan. */
  docNo: z.string().trim().max(60).default(''),
  purpose: noteText,
  method: noteText,
  criteria: noteText,
  scope: noteText,
  remarks: noteText,
});
export type TopicNotesInput = z.infer<typeof topicNotesSchema>;
