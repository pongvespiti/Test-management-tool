/** Requests of the Team page: `…/projects/:projectId/team/…`. */
import { z } from 'zod';
import { idSchema, optionalDate, queryBool } from './common';

/**
 * Which releases are shown: `active` = every active release and the runs of plans without a release
 * (the default; `all` when no release is active), `all`, `none` (plans without a release) or one id.
 */
export const TEAM_RELEASE_CHOICES = ['active', 'all', 'none'] as const;
export const teamReleaseSchema = z.union([z.enum(TEAM_RELEASE_CHOICES), idSchema]);
export type TeamReleaseChoice = z.infer<typeof teamReleaseSchema>;

export const TEAM_VIEWS = ['all', 'noTester', 'overdue', 'unfinished'] as const;
export type TeamView = (typeof TEAM_VIEWS)[number];

export const TEAM_RUN_SORTS = ['group', 'due'] as const;
export type TeamRunSort = (typeof TEAM_RUN_SORTS)[number];

/** Largest `TEAM_ASSIGN_MAX_RUNS` a server may be set to. */
export const TEAM_ASSIGN_HARD_MAX = 500;

const teamFilterFields = {
  release: teamReleaseSchema.optional(),
  view: z.enum(TEAM_VIEWS).default('all'),
  /** Runs the person tests or has a case in. */
  person: idSchema.optional(),
  /** The suite's topic, or the suite name when it has none. */
  topic: z.string().trim().min(1).max(200).optional(),
  suiteId: idSchema.optional(),
  state: z.enum(['not_started', 'in_progress', 'done']).optional(),
  buildId: idSchema.optional(),
  /** Runs due on or before this day. */
  dueBefore: z.iso.date().optional(),
  noDue: queryBool.optional(),
  /** Every word is looked for in topic, sub topic, run code, scenario and tester name. */
  q: z.string().trim().max(200).optional(),
};

export const teamFiltersSchema = z.object(teamFilterFields);
export type TeamFilters = z.infer<typeof teamFiltersSchema>;

export const teamRunsQuerySchema = z.object({
  ...teamFilterFields,
  sort: z.enum(TEAM_RUN_SORTS).default('group'),
  page: z.coerce.number().int().min(1).default(1),
  /** One of `paging.listPageSizes` of GET /options; omitted = the default of the server. */
  pageSize: z.coerce.number().int().min(1).optional(),
});
export type TeamRunsQuery = z.infer<typeof teamRunsQuerySchema>;

export const teamLoadQuerySchema = z.object({ release: teamReleaseSchema.optional() });
export type TeamLoadQuery = z.infer<typeof teamLoadQuerySchema>;

/**
 * Hand runs to people, or back to nobody. `expected…` is what the sender saw: a run that changed
 * meanwhile is left alone. The number of items and repeated runs are checked by the server (422).
 */
export const teamAssignRunsSchema = z.object({
  items: z
    .array(
      z.object({
        runId: idSchema,
        expectedTesterId: idSchema.nullable(),
        expectedDueDate: z.iso.date().nullable(),
        testerId: idSchema.nullable(),
        /** Omitted = keep the due date; empty = clear it. */
        dueDate: optionalDate,
      }),
    )
    .min(1),
  /** Putting back what was there: a previous tester who may not be given runs becomes nobody. */
  undo: z.boolean().optional(),
});
export type TeamAssignRunsInput = z.infer<typeof teamAssignRunsSchema>;
export type TeamAssignItem = TeamAssignRunsInput['items'][number];
