import { z } from 'zod';
import { DEFECT_STATUSES } from '../enums';
import {
  DEFAULT_RELEASE_GATE,
  MAX_RELEASE_GATE_COUNT,
  type ReleaseGate,
} from '../logic/release-gate';
import { csvList, idCsv, idSchema } from './common';

const gateCount = z.number().int().min(0).max(MAX_RELEASE_GATE_COUNT);
const gatePercent = z.number().int().min(0).max(100);

/** Project setting: criteria of the release quality gate (lead). */
export const releaseGateSchema = z.object({
  maxOpenCritical: gateCount,
  maxOpenMajor: gateCount,
  minExecutedPct: gatePercent,
  minPassRatePct: gatePercent,
}) satisfies z.ZodType<ReleaseGate>;

/** Stored gate, or the defaults when missing or out of date. */
export function resolveReleaseGate(raw: unknown): ReleaseGate {
  const parsed = releaseGateSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_RELEASE_GATE;
}

/** Defect statuses left out of the release summary when the request does not say. */
export const DEFAULT_NOT_COUNTED_STATUSES = ['rejected'] as const;

/**
 * Release summary: one release, optionally some of its builds (`builds=3,5`; omitted = all), and
 * the defect statuses not counted (`exclude=rejected`; omitted = the default, empty = none).
 */
export const reportReleaseSummaryQuerySchema = z.object({
  releaseId: idSchema,
  builds: idCsv.optional(),
  exclude: csvList(z.enum(DEFECT_STATUSES)).optional(),
});
export type ReportReleaseSummaryQuery = z.infer<typeof reportReleaseSummaryQuerySchema>;
