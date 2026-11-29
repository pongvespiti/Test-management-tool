import { z } from 'zod';
import { MAX_MATRIX_BUILDS } from '../constants';
import { requiredLine } from './common';
import { reportScopeSchema } from './execution';

/** Built-in dimensions next to the environment labels (they start with "@" so no label clashes). */
export const SUMMARY_TOPIC = '@topic';
/** Sub-topic: the suite of the run. */
export const SUMMARY_SUITE = '@suite';
/** The run itself (its Test ID). */
export const SUMMARY_RUN = '@run';
/** Function: summary group of the run cases, else their top section. */
export const SUMMARY_FUNCTION = '@function';
export const SUMMARY_RELEASE = '@release';
export const SUMMARY_BUILD = '@build';
export const SUMMARY_BUILTIN_KEYS = [
  SUMMARY_TOPIC,
  SUMMARY_SUITE,
  SUMMARY_RUN,
  SUMMARY_FUNCTION,
  SUMMARY_RELEASE,
  SUMMARY_BUILD,
] as const;
/** Most dimensions on one side of the table. */
export const SUMMARY_MAX_DIMS = 6;

const keySchema = z.string().trim().min(1).max(100);

/**
 * Dimensions of one side, outer first. Older views stored one key (or null); both still read.
 * Duplicates are dropped.
 */
const keyListSchema = z
  .union([keySchema, z.array(keySchema)])
  .nullable()
  .optional()
  .transform((v) => (v === null || v === undefined ? [] : Array.isArray(v) ? v : [v]))
  .transform((v) => v.filter((k, i) => v.indexOf(k) === i))
  .pipe(z.array(keySchema).max(SUMMARY_MAX_DIMS));

/** What a summary view shows: dimensions down the rows, across the columns, and the values kept. */
export const summaryViewConfigSchema = z.object({
  rows: keyListSchema,
  cols: keyListSchema,
  /** Dimension key → the values kept (any of them). An empty text is "not set". */
  filters: z.record(keySchema, z.array(z.string().max(200)).max(100)).default({}),
});
export type SummaryViewConfig = z.infer<typeof summaryViewConfigSchema>;

const listOfText = z
  .union([z.string(), z.array(z.string())])
  .transform((v) => (Array.isArray(v) ? v : [v]))
  .pipe(z.array(z.string().max(400)).max(200));

/**
 * `rows` / `cols` pick the dimensions (repeat the parameter for several, outer first), each `f`
 * is `key=value` (several = any of those values).
 */
export const reportSummaryQuerySchema = reportScopeSchema.extend({
  rows: keyListSchema,
  cols: keyListSchema,
  f: listOfText.default([]),
});
export type ReportSummaryQuery = z.infer<typeof reportSummaryQuerySchema>;

export const savedViewInputSchema = z.object({
  name: requiredLine(80),
  shared: z.boolean().default(false),
  config: summaryViewConfigSchema,
});
export type SavedViewInput = z.infer<typeof savedViewInputSchema>;

/** One side of a comparison: a single run (`run:12`) or the latest results of a build (`build:3`). */
export const compareSideSchema = z
  .string()
  .regex(/^(run|build):[1-9]\d{0,9}$/, 'Use run:<id> or build:<id>');

export const reportCompareQuerySchema = z.object({
  base: compareSideSchema,
  target: compareSideSchema,
});
export type ReportCompareQuery = z.infer<typeof reportCompareQuerySchema>;

/** Builds for the "By build" matrix: `builds=3,5,8` (two to `MAX_MATRIX_BUILDS`), optionally one suite. */
export const reportBuildMatrixQuerySchema = z.object({
  builds: z
    .string()
    .regex(/^[1-9]\d{0,9}(,[1-9]\d{0,9})*$/, 'Use a list of build ids, e.g. 3,5')
    .transform((v) => [...new Set(v.split(',').map(Number))])
    .pipe(z.array(z.number().int()).min(2).max(MAX_MATRIX_BUILDS)),
  suiteId: z.coerce.number().int().positive().optional(),
});
export type ReportBuildMatrixQuery = z.infer<typeof reportBuildMatrixQuerySchema>;
