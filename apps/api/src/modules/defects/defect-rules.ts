/**
 * Pure rules of defects: the list filter, the workflow timestamps and the prefill of defects
 * reported from a run case (no database access — unit tested in defect-rules.spec.ts).
 */
import type { Prisma, RunCase, TestPlan, TestRun } from '@tmt/database';
import type { CreateDefectInput, DefectFacetsQuery, DefectSort, DefectStatus } from '@tmt/shared';
import {
  DEFAULT_DEFECT_STUCK_DAYS,
  DEFECT_SORTS,
  NO_ASSIGNEE,
  NO_FIXING_TEAM,
  NOT_STUCK_DEFECT_STATUSES,
  stuckCutoff,
} from '@tmt/shared';
import { escapeLike } from '../../common/http/pagination.js';
import { envOf } from '../execution/execution.queries.js';

/** `BUG-12`, `bug12` or `12` → search by defect number. */
const KEY_SEARCH = /^(?:bug-?)?(\d{1,9})$/i;

/**
 * Order of `GET …/defects`: by last change (default), by creation (newest or oldest first), or the
 * most urgent first (the enums are declared most urgent first, so ascending is right), then the
 * last change.
 */
export function defectOrderBy(
  sort: DefectSort = DEFECT_SORTS[0],
): Prisma.DefectOrderByWithRelationInput[] {
  const recent = [{ updatedAt: 'desc' as const }, { id: 'desc' as const }];
  switch (sort) {
    case 'created':
      return [{ createdAt: 'desc' }, { id: 'desc' }];
    case 'oldest':
      return [{ createdAt: 'asc' }, { id: 'asc' }];
    case 'severity':
      return [{ severity: 'asc' }, ...recent];
    case 'priority':
      return [{ priority: 'asc' }, ...recent];
    case 'updated':
      return recent;
  }
}

/** How "stuck" is decided: days open, counted back from `now` (injected so tests can fix it). */
export interface StuckRule {
  stuckDays: number;
  now: Date;
}

/** `field IN ids` and/or `field IS NULL` when the "nobody" word is picked. */
function idsOrNone<N extends string>(
  field: 'assigneeId' | 'fixingTeamId',
  values: readonly (number | N)[],
  none: N,
): Prisma.DefectWhereInput {
  const ids = values.filter((v): v is number => v !== none);
  return {
    OR: [
      ...(ids.length ? [{ [field]: { in: ids } }] : []),
      ...(values.includes(none) ? [{ [field]: null }] : []),
    ],
  };
}

/**
 * Prisma filter of `GET …/defects` (`listDefectsQuerySchema`), always scoped to the project.
 * `stuck` keeps the defects open longer than `rule.stuckDays` (Closed and Rejected never count).
 */
export function defectListWhere(
  projectId: number,
  q: DefectFacetsQuery,
  rule: StuckRule = { stuckDays: DEFAULT_DEFECT_STUCK_DAYS, now: new Date() },
): Prisma.DefectWhereInput {
  const where: Prisma.DefectWhereInput = { projectId };
  if (q.status?.length) where.status = { in: q.status };
  if (q.severity?.length) where.severity = { in: q.severity };
  if (q.priority?.length) where.priority = { in: q.priority };
  if (q.releaseId?.length) where.releaseId = { in: q.releaseId };
  if (q.buildId?.length) {
    where.OR = [{ foundInBuildId: { in: q.buildId } }, { fixedInBuildId: { in: q.buildId } }];
  }
  const and: Prisma.DefectWhereInput[] = [];
  if (q.assigneeId?.length) and.push(idsOrNone('assigneeId', q.assigneeId, NO_ASSIGNEE));
  if (q.fixingTeamId?.length) and.push(idsOrNone('fixingTeamId', q.fixingTeamId, NO_FIXING_TEAM));
  if (q.stuck) {
    and.push({
      status: { notIn: [...NOT_STUCK_DEFECT_STATUSES] },
      createdAt: { lt: stuckCutoff(rule.stuckDays, rule.now) },
    });
  }
  if (q.runId !== undefined) and.push({ links: { some: { runCase: { runId: q.runId } } } });
  if (q.planId !== undefined) {
    and.push({ links: { some: { runCase: { run: { planId: q.planId } } } } });
  }
  if (q.q) {
    // Prisma's `contains` passes the term into ILIKE unescaped: `%` and `_` must stay literal.
    const pattern = escapeLike(q.q);
    const key = KEY_SEARCH.exec(q.q.trim());
    and.push({
      OR: [
        { title: { contains: pattern, mode: 'insensitive' } },
        { externalKey: { contains: pattern, mode: 'insensitive' } },
        ...(key ? [{ seq: Number(key[1]) }] : []),
      ],
    });
  }
  if (and.length) where.AND = and;
  return where;
}

/**
 * Status after the assignee of a defect was set (`assigneeId` a number) or cleared (`null`):
 * New/Open become Assigned, and Assigned goes back to Open; every later status stays as it is.
 * `undefined` = the assignee was not touched.
 */
export function statusAfterAssignee(
  status: DefectStatus,
  assigneeId: number | null | undefined,
): DefectStatus {
  if (assigneeId === undefined) return status;
  if (assigneeId !== null) return status === 'new' || status === 'open' ? 'assigned' : status;
  return status === 'assigned' ? 'open' : status;
}

/**
 * Assignee to store when the request names a fixing team: an assignee sent in the same request
 * wins, else the team's lead (no lead = the assignee stays as it is). `undefined` = untouched.
 */
export function assigneeForTeam(
  assigneeId: number | null | undefined,
  team: { leadId: number | null } | null,
): number | null | undefined {
  if (assigneeId !== undefined) return assigneeId;
  return team?.leadId ?? undefined;
}

/** Resolved/closed timestamps that follow a workflow move to `to`. */
export function transitionPatch(
  to: DefectStatus,
  now: Date,
): { resolvedAt?: Date | null; closedAt?: Date | null } {
  switch (to) {
    case 'resolved':
      return { resolvedAt: now, closedAt: null };
    case 'closed':
    case 'rejected':
      return { closedAt: now };
    case 'reopened':
      return { resolvedAt: null, closedAt: null };
    default:
      return { closedAt: null };
  }
}

/** `FW: 1.1.6` lines of the filled environment entries of a run (null when none is filled). */
export function runEnvironmentText(run: Pick<TestRun, 'environment'>): string | null {
  return (
    envOf(run)
      .filter((e) => e.value.trim() !== '')
      .map((e) => `${e.label}: ${e.value}`)
      .join('\n') || null
  );
}

/** The run case a defect is reported from, with its run and plan. */
export interface DefectSource {
  rc: RunCase;
  run: TestRun;
  plan: TestPlan;
}

/** The value sent in the request, else the prefill (`null` and `''` count as sent). */
function pick<T>(sent: T | undefined, prefill: T | null): T | null {
  return sent !== undefined ? sent : prefill;
}

/**
 * Row of a new defect. Defects raised from a result default to that result's procedure,
 * expectation, actual result, environment and plan release; fields sent explicitly (also `null`
 * or `''`) win over the prefill.
 */
export function newDefectData(
  projectId: number,
  seq: number,
  reporterId: number,
  body: CreateDefectInput,
  source: DefectSource | null,
): Prisma.DefectUncheckedCreateInput {
  const rc = source?.rc ?? null;
  return {
    projectId,
    seq,
    title: body.title,
    description: body.description ?? null,
    steps: pick(body.steps, rc?.procedure ?? null),
    expected: pick(body.expected, rc?.expected ?? null),
    actual: pick(body.actual, rc?.actualResult ?? null),
    severity: body.severity,
    priority: body.priority,
    assigneeId: body.assigneeId ?? null,
    fixingTeamId: body.fixingTeamId ?? null,
    // Reported with an assignee, a defect starts as Assigned (skipping New and Open).
    status: statusAfterAssignee('new', body.assigneeId ?? null),
    reporterId,
    releaseId: pick(body.releaseId, source?.plan.releaseId ?? null),
    foundIn: body.foundIn ?? null,
    fixedIn: body.fixedIn ?? null,
    // A defect reported from a result is found in the build that run was tested on.
    foundInBuildId: pick(body.foundInBuildId, source?.run.buildId ?? null),
    fixedInBuildId: body.fixedInBuildId ?? null,
    environment: pick(body.environment, source ? runEnvironmentText(source.run) : null),
    externalKey: body.externalKey ?? null,
  };
}
