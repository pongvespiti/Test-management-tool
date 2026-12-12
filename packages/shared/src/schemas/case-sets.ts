import { z } from 'zod';
import { MAX_CASE_SET_CASES } from '../constants';
import { idSchema, optionalText, requiredLine } from './common';

const caseIds = z.array(idSchema).max(MAX_CASE_SET_CASES);

/** `GET …/case-sets?suiteId=` — all sets of the project, or those of one suite. */
export const listCaseSetsQuerySchema = z.object({
  suiteId: z.coerce.number().int().positive().optional(),
});
export type ListCaseSetsQuery = z.infer<typeof listCaseSetsQuerySchema>;

/** New case set of one suite; the cases must be live cases of that suite (422 BAD_CASE). */
export const createCaseSetSchema = z.object({
  suiteId: idSchema,
  name: requiredLine(120),
  description: optionalText(2000),
  caseIds: caseIds.default([]),
});
export type CreateCaseSetInput = z.infer<typeof createCaseSetSchema>;

export const updateCaseSetSchema = z.object({
  name: requiredLine(120).optional(),
  description: optionalText(2000),
});
export type UpdateCaseSetInput = z.infer<typeof updateCaseSetSchema>;

/** Add (cases already in the set are skipped) or remove cases. */
export const caseSetCasesSchema = z.object({ caseIds: caseIds.min(1) });
export type CaseSetCasesInput = z.infer<typeof caseSetCasesSchema>;
