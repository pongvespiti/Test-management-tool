import { idSchema } from '@tmt/shared';

/**
 * Route id parameter (`:projectId`, `:caseId` …): a positive 32-bit integer. Anything else is a
 * 404 — ids that cannot exist are "not found", not "bad request".
 */
export const routeIdSchema = idSchema;

/** `@Param('caseId', ID)` — shorthand for the id parameter options. */
export const ID = { schema: routeIdSchema } as const;
