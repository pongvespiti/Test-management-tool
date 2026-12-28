import { z } from 'zod';
import { CATALOG_LIMITS } from '../constants';
import { idSchema, paginationSchema } from './common';

/** `GET /catalog/models/:modelId/runs`; every filter also works alone. */
export const listCatalogModelRunsQuerySchema = paginationSchema.extend({
  /** Part of a run or class code, an evidence number, or part of a plan number the person may see. */
  q: z.string().trim().max(CATALOG_LIMITS.maxSearch).optional(),
  classId: idSchema.optional(),
  /** Runs linked to this set. */
  configurationId: idSchema.optional(),
});
export type ListCatalogModelRunsQuery = z.infer<typeof listCatalogModelRunsQuerySchema>;
