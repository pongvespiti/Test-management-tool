import { z } from 'zod';
import { MAX_DEFECT_TEAM_MEMBERS } from '../constants';
import { idSchema, requiredLine } from './common';

/** The people of a team: each once, at most `MAX_DEFECT_TEAM_MEMBERS`. */
const memberIds = z
  .array(idSchema)
  .max(MAX_DEFECT_TEAM_MEMBERS)
  .transform((ids) => [...new Set(ids)]);

/** New fixing team; the lead must be an active member who may work on defects (422 BAD_TEAM_LEAD). */
export const createDefectTeamSchema = z.object({
  name: requiredLine(80),
  leadId: idSchema.nullable().default(null),
  /** Every member must be an active member who may work on defects (422 BAD_TEAM_MEMBER); the lead is added. */
  memberIds: memberIds.default([]),
});
export type CreateDefectTeamInput = z.infer<typeof createDefectTeamSchema>;

/** No defaults: a PATCH must never reset what it does not mention. */
export const updateDefectTeamSchema = z.object({
  name: requiredLine(80).optional(),
  leadId: idSchema.nullable().optional(),
  /** Omitted = the members stay as they are (a new lead is added to them). */
  memberIds: memberIds.optional(),
});
export type UpdateDefectTeamInput = z.infer<typeof updateDefectTeamSchema>;
