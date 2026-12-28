import { z } from 'zod';
import { CATALOG_PROPOSAL_KINDS } from '../enums';
import {
  catalogIdFields,
  catalogLabelSchema,
  hasAnyCatalogId,
  NO_CATALOG_ID,
} from './catalog-sets';
import { namesWrongSet, optionalReasonSchema, WRONG_SET } from './catalog-proposals';
import { idSchema } from './common';

/** The unit a run tested, as it was read. An empty ID = not read. */
export const runUnitSchema = z
  .object({
    ...catalogIdFields,
    classId: idSchema,
    /** The set chosen from the list; with four empty IDs its IDs are the reading. */
    configurationId: idSchema.nullable().default(null),
    /** Develop or Final; only when the reading asks for it (`runUnitPlan`). */
    label: catalogLabelSchema.optional(),
    /** The answer to "What happened?"; only when the reading asks for it. */
    kind: z.enum(CATALOG_PROPOSAL_KINDS).optional(),
    /** The recorded set that is wrong, as the person saw it; only with `id_correction`. */
    wrongConfigurationId: idSchema.nullable().default(null),
    note: optionalReasonSchema,
  })
  .refine((v) => v.configurationId !== null || hasAnyCatalogId(v), NO_CATALOG_ID)
  .refine(namesWrongSet, WRONG_SET);
export type RunUnitInput = z.infer<typeof runUnitSchema>;

const updatedAt = z.iso.datetime();

/** `PUT /projects/:projectId/runs/:runId/configuration`. */
export const saveRunUnitSchema = z.object({
  unit: runUnitSchema,
  /** `RunUnitDTO.updatedAt` the person saw; null = the run had no unit. */
  updatedAt: updatedAt.nullable(),
});
export type SaveRunUnitInput = z.infer<typeof saveRunUnitSchema>;

/** `DELETE /projects/:projectId/runs/:runId/configuration`. */
export const removeRunUnitQuerySchema = z.object({ updatedAt });
export type RemoveRunUnitQuery = z.infer<typeof removeRunUnitQuerySchema>;
