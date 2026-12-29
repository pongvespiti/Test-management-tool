import { z } from 'zod';
import { MAX_DEFECT_COPY_ATTACHMENTS, MAX_ENV_ROWS, MAX_LIBRARY_NOTE } from '../constants';
import {
  BULK_SCOPES,
  CASE_PRIORITIES,
  COMMENT_ENTITY_TYPES,
  DEFECT_PRIORITIES,
  DEFECT_SEVERITIES,
  DEFECT_SORTS,
  DEFECT_STATUSES,
  EXECUTED_STATUSES,
  JUDGEMENTS,
  REPORT_MODES,
  JUNIT_MATCH_MODES,
  JUNIT_SKIPPED_AS,
  MATRIX_GROUP_BY,
  PLAN_STATUSES,
  RERUN_STATUSES,
  RESULT_STATUSES,
  RUN_CASE_STATUSES,
} from '../enums';
import {
  csvList,
  idCsv,
  teamCsv,
  personCsv,
  idSchema,
  optionalDate,
  optionalLine,
  optionalText,
  paginationSchema,
  queryBool,
  requiredLine,
} from './common';
import { runUnitSchema } from './run-unit';
import { envKey } from '../logic/env-dimensions';
import { HEX_COLOR } from '../logic/colors';
import { libraryProblems } from '../logic/device-library';
import { tagSchema } from './library';

export const envEntrySchema = z.object({
  label: requiredLine(100),
  value: z.string().max(500).default(''),
});
export type EnvEntry = z.infer<typeof envEntrySchema>;

export const createPlanSchema = z.object({
  releaseId: idSchema.nullable().optional(),
  docNo: requiredLine(60),
  title: requiredLine(300),
  purpose: optionalText(8000),
  testMethod: optionalText(8000),
  judgementCriteria: optionalText(8000),
  rawDataPath: optionalText(1000),
  /** How the test reports are cut (default: one per run). */
  reportMode: z.enum(REPORT_MODES).optional(),
  /** Planned first and last day of testing; start must not be after due (422 BAD_DATES). */
  startDate: optionalDate,
  dueDate: optionalDate,
  templateId: idSchema.nullable().optional(),
});
export type CreatePlanInput = z.infer<typeof createPlanSchema>;

export const updatePlanSchema = createPlanSchema.partial().extend({
  overallJudgement: z.enum(JUDGEMENTS).nullable().optional(),
  judgementNote: optionalText(8000),
});
export type UpdatePlanInput = z.infer<typeof updatePlanSchema>;

export const listPlansQuerySchema = z.object({
  releaseId: idSchema.optional(),
});

/**
 * `GET …/runs`: the runs of every plan of the project (newest activity first, paged). All given
 * filters are ANDed. `from`/`to` (inclusive) match a run whose tested date or due date is inside.
 */
export const listProjectRunsQuerySchema = paginationSchema
  .extend({
    q: z.string().trim().max(200).optional(),
    planStatus: csvList(z.enum(PLAN_STATUSES)).optional(),
    planId: idCsv.optional(),
    /** The suite's topic (a suite without one stands for itself, as in the test plan). */
    topic: z.string().trim().min(1).max(200).optional(),
    /** One sub-topic = one suite. */
    suiteId: idCsv.optional(),
    testerId: idCsv.optional(),
    buildId: idCsv.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
    /**
     * `topic`: one list in the order of the groups (Topic, then Sub topic, then most recently
     * changed), so a page can be cut anywhere and the groups of `GET …/runs/groups` say where each
     * group starts. Omitted: most recently changed first.
     */
    group: z.enum(['topic']).optional(),
    /** `newest`: the run created last first, for picking a run. Ignored with `group`. */
    order: z.enum(['newest']).optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '`from` must not be after `to`',
    path: ['to'],
  });
export type ListProjectRunsQuery = z.infer<typeof listProjectRunsQuerySchema>;

/** Same filters as the run list, without paging: every matching run is counted into its group. */
export const listRunGroupsQuerySchema = z
  .object({
    q: z.string().trim().max(200).optional(),
    planStatus: csvList(z.enum(PLAN_STATUSES)).optional(),
    planId: idCsv.optional(),
    topic: z.string().trim().min(1).max(200).optional(),
    suiteId: idCsv.optional(),
    testerId: idCsv.optional(),
    buildId: idCsv.optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    message: '`from` must not be after `to`',
    path: ['to'],
  });
export type ListRunGroupsQuery = z.infer<typeof listRunGroupsQuerySchema>;

export const runCodeSchema = requiredLine(60);

/**
 * Which library cases go into a run. All given filters are ANDed; omitted filters do not restrict.
 * Deprecated and deleted cases are never added.
 */
export const runCaseFilterFields = {
  /** Restrict to these sections (and their sub-sections). */
  sectionIds: z.array(idSchema).max(2000).optional(),
  /** Only the live cases of this case set (it must belong to the run's suite → 422 BAD_CASE_SET). */
  caseSetId: idSchema.optional(),
  /** Explicit case selection (cases must belong to the suite → 422 BAD_CASE). */
  caseIds: z.array(idSchema).max(5000).optional(),
  /** Only cases with one of these priorities. */
  priorities: z.array(z.enum(CASE_PRIORITIES)).max(4).optional(),
  /** Only cases having at least one of these tags (case-insensitive). */
  tags: z.array(tagSchema).max(30).optional(),
  /** Only cases with these review statuses (default: ready). */
  caseStatuses: z.array(z.enum(RUN_CASE_STATUSES)).min(1).default(['ready']),
};

export const createRunSchema = z.object({
  suiteId: idSchema,
  code: runCodeSchema,
  scenario: optionalLine(300),
  environment: z.array(envEntrySchema).max(MAX_ENV_ROWS).default([]),
  testerId: idSchema.nullable().optional(),
  /** Build under test; must belong to the plan's release (422 BAD_BUILD). */
  buildId: idSchema.nullable().optional(),
  testedDate: optionalDate,
  dueDate: optionalDate,
  /** Document number of the run's test report (from the company system; may be shared). */
  reportDocNo: optionalLine(60),
  /** The unit that is tested; left out = none. */
  unit: runUnitSchema.optional(),
  ...runCaseFilterFields,
});
export type CreateRunInput = z.infer<typeof createRunSchema>;

/** Add more library cases (snapshots) to an existing run; cases already in the run are skipped. */
export const addRunCasesSchema = z.object(runCaseFilterFields);
export type AddRunCasesInput = z.infer<typeof addRunCasesSchema>;

/** Remove run cases. Testers may remove untested ones; removing executed ones needs lead. */
export const removeRunCasesSchema = z.object({
  runCaseIds: z.array(idSchema).min(1).max(2000),
});
export type RemoveRunCasesInput = z.infer<typeof removeRunCasesSchema>;

/** New run in the same plan with the cases of a source run whose current result is in `statuses`. */
export const rerunSchema = z.object({
  code: runCodeSchema,
  scenario: optionalLine(300),
  statuses: z.array(z.enum(RERUN_STATUSES)).min(1).default(['ng', 'blocked']),
  /** Only these run cases of the source run (that also match `statuses`); omitted = all matching. */
  runCaseIds: z.array(idSchema).min(1).max(2000).optional(),
  /** Copy the source run's environment (ignored when `environment` is given). */
  copyEnvironment: z.boolean().default(true),
  environment: z.array(envEntrySchema).max(MAX_ENV_ROWS).optional(),
  testerId: idSchema.nullable().optional(),
  /** Build of the new run; omitted = the source run's build. */
  buildId: idSchema.nullable().optional(),
  /** Keep each run case's assignee from the source run. */
  keepAssignees: z.boolean().default(true),
  /**
   * false (default): reuse the source run's case snapshot (same steps the failure was found with).
   * true: take a fresh snapshot from the current library version (falls back to the old snapshot
   * when the library case was deleted).
   */
  refreshFromLibrary: z.boolean().default(false),
});
export type RerunInput = z.infer<typeof rerunSchema>;

/** Assign run cases to a project member (tester or lead); null = unassign (falls back to the run tester). */
export const assignRunCasesSchema = z.object({
  runCaseIds: z.array(idSchema).min(1).max(2000),
  assigneeId: idSchema.nullable(),
});
export type AssignRunCasesInput = z.infer<typeof assignRunCasesSchema>;

export const updateRunSchema = z.object({
  code: runCodeSchema.optional(),
  scenario: optionalLine(300),
  environment: z.array(envEntrySchema).max(MAX_ENV_ROWS).optional(),
  testerId: idSchema.nullable().optional(),
  buildId: idSchema.nullable().optional(),
  testedDate: optionalDate,
  dueDate: optionalDate,
  judgement: z.enum(JUDGEMENTS).nullable().optional(),
  judgementNote: optionalText(8000),
  remark: optionalText(8000),
  reportDocNo: optionalLine(60),
  sortOrder: z.number().int().optional(),
});
export type UpdateRunInput = z.infer<typeof updateRunSchema>;

export const duplicateRunSchema = z.object({
  code: runCodeSchema,
  scenario: optionalLine(300),
  environment: z.array(envEntrySchema).max(MAX_ENV_ROWS).optional(),
  testerId: idSchema.nullable().optional(),
  /** Omitted = the source run's build. */
  buildId: idSchema.nullable().optional(),
  reportDocNo: optionalLine(60),
});
export type DuplicateRunInput = z.infer<typeof duplicateRunSchema>;

/** Key that makes a repeated save of a result safe (see `clientKey`). */
export const resultKeySchema = z.string().regex(/^[A-Za-z0-9_-]{8,64}$/);

/** Result of one step of a step-by-step run case (index-aligned with `RunCaseDTO.steps`). */
export const stepResultSchema = z.object({
  status: z.enum(RESULT_STATUSES),
  actual: z.string().max(10000).default(''),
});
export type StepResultInput = z.infer<typeof stepResultSchema>;

export const setResultSchema = z.object({
  status: z.enum(RESULT_STATUSES),
  actualResult: optionalText(20000),
  remark: optionalText(20000),
  elapsedSec: z.number().int().min(0).max(864000).nullable().optional(),
  /** Time away from the keyboard the tester chose to count (kept apart from `elapsedSec`). */
  waitingSec: z.number().int().min(0).max(864000).nullable().optional(),
  /**
   * Step results; length must equal the run case's step count (422 STEP_COUNT_MISMATCH).
   * Omitted = keep the current step results; null = clear them.
   */
  stepResults: z.array(stepResultSchema).max(300).nullable().optional(),
  /**
   * The newest history entry the person saw when entering this result (null = the case had none).
   * If another result was recorded since, the save is refused (409 RESULT_CHANGED). Omitted = no
   * check (API tokens, imports).
   */
  lastResultId: idSchema.nullable().optional(),
  /** Made up once per save by the client: a retry with the same key records nothing twice. */
  clientKey: resultKeySchema.optional(),
  /** Who typed the result; refused if the session now belongs to somebody else. */
  savedBy: idSchema.optional(),
});
export type SetResultInput = z.infer<typeof setResultSchema>;

export const bulkResultSchema = z.object({
  runCaseIds: z.array(idSchema).min(1).max(2000),
  status: z.enum(EXECUTED_STATUSES),
  /**
   * `untested`: only the cases that are still untested (decided by the server under the row lock),
   * the others are counted as skipped. `all`: replace the result of every case; a case that had a
   * result gets the shared text (or none) as its actual result and loses its step results. Omitted:
   * every case, keeping actual results and step results (API tokens).
   */
  scope: z.enum(BULK_SCOPES).optional(),
  /** One text for every case that is set; required for NG saved in the app (422 NG_NEEDS_TEXT). */
  actualResult: optionalText(20000),
  /**
   * What the person saw per case (see `setResultSchema.lastResultId`). A case with a newer result
   * is left as it is and named in the answer. Cases not listed are not checked.
   */
  lastResults: z
    .array(z.object({ runCaseId: idSchema, lastResultId: idSchema.nullable() }))
    .max(2000)
    .optional(),
  clientKey: resultKeySchema.optional(),
  /** See `setResultSchema.savedBy`. */
  savedBy: idSchema.optional(),
});
export type BulkResultInput = z.infer<typeof bulkResultSchema>;

/** `POST …/runs/:runId/results/undo`: takes back own results that are still the newest of their case. */
export const undoResultsSchema = z.object({
  /** History entries to undo (`savedResultId` of a save, `resultIds` of a bulk result). */
  resultIds: z.array(idSchema).min(1).max(2000),
  /** See `setResultSchema.savedBy`. */
  savedBy: idSchema.optional(),
});
export type UndoResultsInput = z.infer<typeof undoResultsSchema>;

export const matrixQuerySchema = z.object({
  groupBy: z.enum(MATRIX_GROUP_BY).default('summary'),
});

/** Editable defect fields (no defaults, so they can be reused for PATCH). */
const defectFields = {
  title: requiredLine(300),
  description: optionalText(20000),
  steps: optionalText(20000),
  expected: optionalText(20000),
  actual: optionalText(20000),
  severity: z.enum(DEFECT_SEVERITIES),
  priority: z.enum(DEFECT_PRIORITIES),
  assigneeId: idSchema.nullable().optional(),
  /** Sending a defect to a team assigns the team's lead unless `assigneeId` is given. */
  fixingTeamId: idSchema.nullable().optional(),
  releaseId: idSchema.nullable().optional(),
  foundIn: optionalLine(300),
  fixedIn: optionalLine(300),
  foundInBuildId: idSchema.nullable().optional(),
  fixedInBuildId: idSchema.nullable().optional(),
  environment: optionalText(2000),
  externalKey: optionalLine(100),
};

export const createDefectSchema = z.object({
  ...defectFields,
  severity: defectFields.severity.default('major'),
  priority: defectFields.priority.default('medium'),
  /** Link the new defect to this run case (NG result). */
  runCaseId: idSchema.optional(),
  /** Step (0-based) of that run case the defect is logged from (an NG step). */
  stepIndex: z.number().int().min(0).optional(),
  /** Files of the run case (case or step level) or of its test case to copy into the defect. */
  copyAttachmentIds: z.array(z.string().uuid()).max(MAX_DEFECT_COPY_ATTACHMENTS).optional(),
});

/** The request the API accepts: `createDefectSchema` plus the rules that tie its fields together. */
export const createDefectRequestSchema = createDefectSchema.superRefine((v, ctx) => {
  for (const key of ['stepIndex', 'copyAttachmentIds'] as const) {
    if (v[key] !== undefined && v.runCaseId === undefined) {
      ctx.addIssue({ code: 'custom', path: [key], message: 'Needs runCaseId' });
    }
  }
  if (v.copyAttachmentIds && new Set(v.copyAttachmentIds).size !== v.copyAttachmentIds.length) {
    ctx.addIssue({ code: 'custom', path: ['copyAttachmentIds'], message: 'Duplicate files' });
  }
});
export type CreateDefectInput = z.infer<typeof createDefectRequestSchema>;

/** No defaults here: a PATCH must never reset fields it does not mention. */
export const updateDefectSchema = z.object(defectFields).partial();
export type UpdateDefectInput = z.infer<typeof updateDefectSchema>;

export const transitionDefectSchema = z.object({
  to: z.enum(DEFECT_STATUSES),
  comment: optionalText(5000),
  /** Build with the fix; required to reach Ready for Verification when the defect has none. */
  fixedInBuildId: idSchema.nullish(),
});
export type TransitionDefectInput = z.infer<typeof transitionDefectSchema>;

export const listDefectsQuerySchema = paginationSchema.extend({
  status: csvList(z.enum(DEFECT_STATUSES)).optional(),
  severity: csvList(z.enum(DEFECT_SEVERITIES)).optional(),
  priority: csvList(z.enum(DEFECT_PRIORITIES)).optional(),
  releaseId: idCsv.optional(),
  /** Defects found in or fixed in this build. */
  buildId: idCsv.optional(),
  planId: idSchema.optional(),
  runId: idSchema.optional(),
  /** Assignees (ids and/or `none` for defects with no assignee). */
  assigneeId: personCsv.optional(),
  /** Fixing teams (ids and/or `none` for defects sent to no team). */
  fixingTeamId: teamCsv.optional(),
  q: z.string().trim().max(200).optional(),
  /**
   * Only "stuck" defects: open longer than the project's `defectStuckDays`, counted from when they
   * were reported; Closed and Rejected never count.
   */
  stuck: queryBool.optional(),
  /** Order of the list; omitted = the first of `DEFECT_SORTS` (most recently updated). */
  sort: z.enum(DEFECT_SORTS).optional(),
});
export type ListDefectsQuery = z.infer<typeof listDefectsQuerySchema>;
/** Same filters as the defect list, without paging (value counts of the filter menus). */
export const defectFacetsQuerySchema = listDefectsQuerySchema.omit({
  page: true,
  pageSize: true,
  sort: true,
});
export type DefectFacetsQuery = z.infer<typeof defectFacetsQuerySchema>;

export const linkDefectSchema = z.object({ runCaseId: idSchema });

export const createCommentSchema = z.object({
  entityType: z.enum(COMMENT_ENTITY_TYPES),
  entityId: idSchema,
  body: requiredLine(5000),
  /** Reply to this top-level comment (test report comments only). */
  parentId: idSchema.optional(),
  /** Cell of the test plan table (test report comments only). */
  anchor: z
    .string()
    .regex(/^(row:\d+:[a-zA-Z]+|topic:\d+)$/)
    .max(100)
    .optional(),
});
export type CreateCommentInput = z.infer<typeof createCommentSchema>;

export const listCommentsQuerySchema = z.object({
  entityType: z.enum(COMMENT_ENTITY_TYPES),
  entityId: idSchema,
});

export const dashboardQuerySchema = z.object({
  releaseId: idSchema.optional(),
});

/** "My work" (mine or of another member): the day, the Monday-to-Sunday week or the calendar month that contains `date` (default: today). */
export const MY_WORK_RANGES = ['day', 'week', 'month'] as const;
export type MyWorkRange = (typeof MY_WORK_RANGES)[number];
export const myWorkQuerySchema = z.object({
  range: z.enum(MY_WORK_RANGES).default('day'),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date as YYYY-MM-DD')
    .optional(),
  /** Another member, or somebody with work in the project (default: the signed-in user). */
  userId: idSchema.optional(),
});
export type MyWorkQuery = z.infer<typeof myWorkQuerySchema>;

// ---------------------------------------------------------------- topics (work by suite)

/**
 * Topics of a release with the progress of their runs. `userId` limits the list to the runs of one
 * person (tester of the run, or a case of it is assigned to them) and counts their cases beside the
 * whole run; another person's list is for managers and leads.
 */
export const topicsQuerySchema = z.object({
  releaseId: idSchema.optional(),
  userId: idSchema.optional(),
  /** Show one topic only (the suite's topic, or the suite name when it has none). */
  topic: z.string().trim().min(1).max(200).optional(),
  /** Show one sub-topic (suite) only. */
  suiteId: idSchema.optional(),
});
export type TopicsQuery = z.infer<typeof topicsQuerySchema>;

/** Give one run to a person (null = take it away); managers and leads, who cannot edit runs. */
export const assignRunSchema = z.object({
  runId: idSchema,
  testerId: idSchema.nullable(),
  /** Omitted = keep the due date; empty = clear it. */
  dueDate: optionalDate,
});
export type AssignRunInput = z.infer<typeof assignRunSchema>;

// ---------------------------------------------------------------- automation (JUnit XML)

/** Query string of `POST …/runs/:runId/junit` (multipart field `file`). */
export const junitImportQuerySchema = z.object({
  matchBy: z.enum(JUNIT_MATCH_MODES).default('auto'),
  /** true = only report what would change. */
  dryRun: queryBool.default(false),
  /** Create library cases (and run cases) for tests that match nothing. */
  createMissing: queryBool.default(false),
  skippedAs: z.enum(JUNIT_SKIPPED_AS).default('nt'),
});
export type JunitImportQuery = z.infer<typeof junitImportQuerySchema>;

// ---------------------------------------------------------------- reports

/** Scope shared by the report endpoints. `planId` wins over `releaseId`; none = whole project. */
export const reportScopeSchema = z.object({
  releaseId: idSchema.optional(),
  planId: idSchema.optional(),
});

export const reportTrendQuerySchema = reportScopeSchema.extend({
  days: z.coerce.number().int().min(1).max(365).default(30),
});
export type ReportTrendQuery = z.infer<typeof reportTrendQuerySchema>;

export const reportDefectsQuerySchema = z.object({
  releaseId: idSchema.optional(),
  days: z.coerce.number().int().min(1).max(365).default(30),
});
export type ReportDefectsQuery = z.infer<typeof reportDefectsQuerySchema>;

export const reportCoverageQuerySchema = z.object({
  releaseId: idSchema.optional(),
});

// ---------------------------------------------------------------- environment dimensions

const dimensionValueSchema = z.object({
  value: requiredLine(200),
  parent: z.string().trim().max(200).nullable().default(null),
});

/** `PUT …/env-dimensions` — the whole set of lists of the project. */
export const envDimensionsSchema = z
  .object({
    dimensions: z
      .array(
        z.object({
          label: requiredLine(100),
          parent: z.string().trim().max(100).nullable().default(null),
          values: z.array(dimensionValueSchema).max(500),
        }),
      )
      .max(30),
  })
  .superRefine((input, ctx) => {
    const labels = new Map<string, number>();
    input.dimensions.forEach((d, i) => {
      const key = envKey(d.label);
      if (labels.has(key)) {
        ctx.addIssue({
          code: 'custom',
          path: ['dimensions', i, 'label'],
          message: 'Duplicate list',
        });
      }
      labels.set(key, i);
    });
    input.dimensions.forEach((d, i) => {
      if (d.parent === null) return;
      const parent = input.dimensions[labels.get(envKey(d.parent)) ?? -1];
      if (!parent || envKey(parent.label) === envKey(d.label) || parent.parent !== null) {
        ctx.addIssue({
          code: 'custom',
          path: ['dimensions', i, 'parent'],
          message: 'Depends on a list that exists and has no parent itself',
        });
      }
    });
  });
export type EnvDimensionsInput = z.infer<typeof envDimensionsSchema>;

/**
 * `POST …/env-dimensions/rename` — renames a list (its label) or one value of a list in the lists,
 * in every run environment, in suite environment templates and in saved summary views.
 */
export const renameEnvSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('list'), from: requiredLine(100), to: requiredLine(100) }),
  z.object({
    kind: z.literal('value'),
    list: requiredLine(100),
    from: requiredLine(200),
    to: requiredLine(200),
  }),
]);
export type RenameEnvInput = z.infer<typeof renameEnvSchema>;

/** `GET …/device-library/rename-preview` — what a rename of this type or value would touch. */
export const renamePreviewQuerySchema = z
  .object({
    kind: z.enum(['list', 'value']),
    /** The type of the value (kind `value` only). */
    list: requiredLine(100).optional(),
    from: requiredLine(200),
  })
  .refine((q) => q.kind === 'list' || q.list !== undefined, { path: ['list'] });
export type RenamePreviewQuery = z.infer<typeof renamePreviewQuerySchema>;

const libraryId = z.string().trim().min(1).max(40);

/** `PUT …/device-library` — the whole library of the project (types and items). */
export const deviceLibrarySchema = z
  .object({
    types: z
      .array(
        z.object({
          id: libraryId,
          label: requiredLine(100),
          color: z.string().regex(HEX_COLOR).nullable().default(null),
          group: z.string().trim().max(60).default(''),
          headerColor: z.string().regex(HEX_COLOR).nullable().default(null),
        }),
      )
      .max(200),
    items: z
      .array(
        z.object({
          id: libraryId,
          typeId: libraryId,
          value: z.string().trim().max(200),
          parentId: libraryId.nullable().default(null),
          note: z.string().trim().max(MAX_LIBRARY_NOTE).default(''),
          color: z.string().regex(HEX_COLOR).nullable().default(null),
          retired: z.boolean().optional(),
        }),
      )
      .max(15000),
    revision: z.number().int().min(0).optional(),
  })
  .superRefine((lib, ctx) => {
    for (const p of libraryProblems(lib)) {
      ctx.addIssue({ code: 'custom', path: [p.code, p.id], message: p.code });
    }
  });
/** What the API receives after validation (colour and group fields filled with defaults). */
export type DeviceLibraryInput = z.infer<typeof deviceLibrarySchema>;
/** What a client may send: the colour and group fields can be left out. */
export type DeviceLibraryBody = z.input<typeof deviceLibrarySchema>;

/** `POST …/device-library/map` — respell a value typed outside the library to a listed one. */
export const mapUnlistedSchema = z.object({
  label: requiredLine(100),
  from: requiredLine(200),
  to: requiredLine(200),
});
export type MapUnlistedInput = z.infer<typeof mapUnlistedSchema>;
