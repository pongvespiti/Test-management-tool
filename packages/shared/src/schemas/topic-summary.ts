import { z } from 'zod';
import { MATRIX_GROUP_BY } from '../enums';
import { idSchema, requiredLine, queryBool } from './common';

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
  /** Excel only: leave the Approved / Checked / Made boxes empty, to sign by hand. */
  blank: queryBool.optional(),
  /** Plan of an earlier step whose results of the same topic are added for reference. */
  refPlanId: idSchema.optional(),
});
export type TopicSummaryQuery = z.infer<typeof topicSummaryQuerySchema>;

const noteText = z.string().max(4000).optional();

/**
 * Texts of a topic's report and its row in the test plan form, saved for this plan. Fields left
 * out keep their saved value (a new row starts empty). The texts (purpose … remarks) are offered
 * to the next plan of the topic; the document number and the overrides (devices, PIC, result,
 * remark of the test plan) belong to this plan only. An empty override means "generated".
 */
export const topicNotesSchema = z.object({
  topic: requiredLine(200),
  /** Document number of this topic's test report (e.g. 26TR-TEAM-11-047); listed in the test plan. */
  docNo: z.string().trim().max(60).optional(),
  purpose: noteText,
  method: noteText,
  criteria: noteText,
  scope: noteText,
  remarks: noteText,
  /** Device under test as typed (one line per device); empty = from the runs' environments. */
  devices: noteText,
  /** Person in charge as typed; empty = the testers of the runs. */
  pic: z.string().trim().max(200).optional(),
  /** Result as typed (e.g. PASS); empty = from the results. */
  result: z.string().trim().max(60).optional(),
  /** Remark column of the test plan form. */
  planRemark: noteText,
});
export type TopicNotesInput = z.infer<typeof topicNotesSchema>;
