import { z } from 'zod';
import { idSchema, requiredLine } from './common';

/** New fixing team; the lead must be an active member who may work on defects (422 BAD_TEAM_LEAD). */
export const createDefectTeamSchema = z.object({
  name: requiredLine(80),
  leadId: idSchema.nullable().default(null),
});
export type CreateDefectTeamInput = z.infer<typeof createDefectTeamSchema>;

/** No defaults: a PATCH must never reset what it does not mention. */
export const updateDefectTeamSchema = z.object({
  name: requiredLine(80).optional(),
  leadId: idSchema.nullable().optional(),
});
export type UpdateDefectTeamInput = z.infer<typeof updateDefectTeamSchema>;
