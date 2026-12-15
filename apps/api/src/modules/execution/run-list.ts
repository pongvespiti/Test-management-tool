/**
 * Pure rule of the project-wide run list: the Prisma filter of `GET …/runs`
 * (`listProjectRunsQuerySchema`; the paging fields are not read, so `listRunGroupsQuerySchema` fits too), always scoped to the project (no database access — unit tested
 * in run-list.spec.ts).
 */
import type { Prisma } from '@tmt/database';
import type { ListRunGroupsQuery } from '@tmt/shared';
import { escapeLike } from '../../common/http/pagination.js';
import { parseDateOnly } from '../../common/users/user-refs.js';

export function projectRunsWhere(
  projectId: number,
  q: ListRunGroupsQuery,
): Prisma.TestRunWhereInput {
  const plan: Prisma.TestPlanWhereInput = { projectId };
  if (q.planStatus?.length) plan.status = { in: q.planStatus };
  const where: Prisma.TestRunWhereInput = { plan };
  if (q.planId?.length) where.planId = { in: q.planId };
  if (q.suiteId?.length) where.suiteId = { in: q.suiteId };
  if (q.testerId?.length) where.testerId = { in: q.testerId };
  if (q.buildId?.length) where.buildId = { in: q.buildId };
  const and: Prisma.TestRunWhereInput[] = [];
  if (q.topic) {
    // A suite without a topic stands for its own name (the heading of the test plan).
    const same = { equals: q.topic, mode: 'insensitive' as const };
    and.push({ OR: [{ suite: { topic: same } }, { suite: { topic: null, name: same } }] });
  }
  if (q.from || q.to) {
    const range = {
      gte: parseDateOnly(q.from) ?? undefined,
      lte: parseDateOnly(q.to) ?? undefined,
    };
    and.push({ OR: [{ testedDate: range }, { dueDate: range }] });
  }
  if (q.q) {
    // Prisma's `contains` passes the term into ILIKE unescaped: `%` and `_` must stay literal.
    const contains = { contains: escapeLike(q.q), mode: 'insensitive' as const };
    and.push({
      OR: [
        { code: contains },
        { scenario: contains },
        { reportDocNo: contains },
        { suite: { name: contains } },
        { plan: { docNo: contains } },
        { plan: { title: contains } },
      ],
    });
  }
  if (and.length) where.AND = and;
  return where;
}
