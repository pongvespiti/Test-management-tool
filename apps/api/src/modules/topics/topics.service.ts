import { Injectable } from '@nestjs/common';
import {
  can,
  emptyCounts,
  isRunOpen,
  isRunOverdue,
  totalOf,
  type AssignRunInput,
  type AssignRunResultDTO,
  type NamedRef,
  type ResultStatus,
  type StatusCounts,
  type TopicGroupDTO,
  type TopicRunDTO,
  type TopicsDTO,
  type TopicsQuery,
  type TopicSuiteDTO,
} from '@tmt/shared';
import { forbidden, notFound } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { loadProjectPerson } from '../../common/users/project-person.js';
import { dateOnly, loadUserRefs, toUserRef } from '../../common/users/user-refs.js';
import { AppConfig } from '../../config/app-config.js';
import { PrismaService, type Db } from '../../prisma/prisma.service.js';
import { pickRelease } from '../dashboard/dashboard.service.js';
import { assertPlanEditable, getRunInProject } from '../execution/execution.queries.js';
import { TeamAssignService } from '../team/team-assign.service.js';
import { localDate } from '../reports/report-dates.js';
import { planScopeSql } from '../reports/reports.service.js';
import { loadOpenRuns } from '../reports/run-load.js';
import { earliest, stateOf, sumsOf, topicOf } from './topics.compute.js';

interface RunAggregate {
  counts: StatusCounts;
  minutes: number;
}

const NO_RESULTS: RunAggregate = { counts: emptyCounts(), minutes: 0 };

/** Work by topic: progress of the runs of a release, and handing runs out to people. */
@Injectable()
export class TopicsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly assignments: TeamAssignService,
  ) {}

  async get(
    ctx: ProjectContext,
    me: AuthUser,
    q: TopicsQuery,
    now = new Date(),
  ): Promise<TopicsDTO> {
    // Everyone sees their own list; the whole team and other people are for managers and leads.
    const seesTeam = can(ctx.role, 'viewTeam');
    if ((q.userId === undefined || q.userId !== me.id) && !seesTeam) {
      throw forbidden('The team view needs the manager role in this project');
    }
    const db = this.prisma.db;
    const tz = this.config.reportTimezone;
    const today = localDate(now, tz);

    const releases = await db.release.findMany({
      where: { projectId: ctx.id },
      orderBy: [{ startDate: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
    });
    const release = pickRelease(releases, q.releaseId);
    const releaseRefs: NamedRef[] = releases.map((r) => ({ id: r.id, name: r.name }));

    let user: TopicsDTO['user'] = null;
    if (q.userId !== undefined) {
      user = q.userId === me.id ? toUserRef(me) : await loadProjectPerson(db, ctx.id, q.userId);
    }
    const userId = user?.id;
    const inRelease = { projectId: ctx.id, ...(release && { releaseId: release.id }) };

    const runs = await db.testRun.findMany({
      where: {
        plan: inRelease,
        ...(userId !== undefined && {
          OR: [{ testerId: userId }, { runCases: { some: { assigneeId: userId } } }],
        }),
      },
      include: {
        plan: { select: { id: true, docNo: true, status: true } },
        suite: { select: { id: true, name: true, prefix: true, topic: true, sortOrder: true } },
        build: { select: { id: true, name: true } },
      },
      orderBy: [
        { suite: { sortOrder: 'asc' } },
        { suiteId: 'asc' },
        { sortOrder: 'asc' },
        { id: 'asc' },
      ],
    });

    const runIds = runs.map((r) => r.id);
    const whole = await loadAggregates(db, runIds);
    const own = userId === undefined ? whole : await loadAggregates(db, runIds, userId);
    const testers = await loadUserRefs(
      db,
      runs.map((r) => r.testerId),
    );

    const runDtos = new Map<number, TopicRunDTO[]>();
    for (const run of runs) {
      const { counts, minutes } = own.get(run.id) ?? NO_RESULTS;
      const runCounts = (whole.get(run.id) ?? NO_RESULTS).counts;
      // The person's cases can be done while the run is not: state and overdue are the run's.
      const state = stateOf(runCounts);
      const due = dateOnly(run.dueDate);
      const dto: TopicRunDTO = {
        id: run.id,
        code: run.code,
        scenario: run.scenario,
        planId: run.plan.id,
        planDocNo: run.plan.docNo,
        planStatus: run.plan.status,
        tester: run.testerId === null ? null : (testers.get(run.testerId) ?? null),
        build: run.build,
        dueDate: due,
        overdue: isRunOverdue(
          { dueDate: due, planStatus: run.plan.status, counts: runCounts },
          today,
        ),
        counts,
        total: totalOf(counts),
        remainingEstimateMinutes: minutes,
        runCounts,
        runTotal: totalOf(runCounts),
        state,
      };
      runDtos.set(run.suiteId, [...(runDtos.get(run.suiteId) ?? []), dto]);
    }

    const groups = new Map<string, TopicGroupDTO>();
    const options = new Map<string, Map<number, string>>();
    const wantTopic = q.topic?.toLowerCase();
    for (const run of runs) {
      const list = runDtos.get(run.suiteId)!;
      const topic = topicOf(run.suite);
      options.set(topic, (options.get(topic) ?? new Map()).set(run.suite.id, run.suite.name));
      if (wantTopic !== undefined && topic.toLowerCase() !== wantTopic) continue;
      if (q.suiteId !== undefined && run.suiteId !== q.suiteId) continue;
      if (groups.get(topic)?.suites.some((s) => s.suite.id === run.suiteId)) continue;
      const due = earliest(
        list
          .filter((r) => isRunOpen({ planStatus: r.planStatus, counts: r.runCounts }))
          .map((r) => r.dueDate),
      );
      const suite: TopicSuiteDTO = {
        suite: { id: run.suite.id, name: run.suite.name, prefix: run.suite.prefix },
        runs: list,
        ...sumsOf(list),
        dueDate: due,
        overdue: list.some((r) => r.overdue),
      };
      const suitesOfTopic = [...(groups.get(topic)?.suites ?? []), suite];
      groups.set(topic, { topic, suites: suitesOfTopic, ...sumsOf(suitesOfTopic) });
    }

    let suitesWithoutRuns: TopicsDTO['suitesWithoutRuns'] = [];
    let openRuns: TopicsDTO['openRuns'] = null;
    if (seesTeam) {
      const suites = await db.suite.findMany({
        where: { projectId: ctx.id, isArchived: false, runs: { none: { plan: inRelease } } },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: { id: true, name: true, topic: true },
      });
      suitesWithoutRuns = suites.map((s) => ({ id: s.id, name: s.name, topic: topicOf(s) }));
      openRuns = await loadOpenRuns(
        db,
        planScopeSql({ projectId: ctx.id, ...(release && { releaseId: release.id }) }),
      );
    }

    return {
      release: release ? { id: release.id, name: release.name } : null,
      releases: releaseRefs,
      user,
      timezone: tz,
      topics: [...groups.values()],
      filterOptions: [...options].map(([topic, suites]) => ({
        topic,
        suites: [...suites].map(([id, name]) => ({ id, name })),
      })),
      openRuns,
      suitesWithoutRuns,
    };
  }

  /** Gives one run to a person (or takes it back); a run in a completed plan is refused (409). */
  async assignRun(
    ctx: ProjectContext,
    me: AuthUser,
    input: AssignRunInput,
  ): Promise<AssignRunResultDTO> {
    const { plan } = await getRunInProject(this.prisma.db, ctx.id, input.runId);
    assertPlanEditable(plan);
    const [result] = await this.assignments.assign(ctx, me, [input], { checkDone: false });
    if (result!.outcome === 'not_found') throw notFound('Test run', 'RUN_NOT_FOUND');
    // The plan was completed between the first look and the lock.
    if (result!.outcome === 'plan_locked') assertPlanEditable({ ...plan, status: 'completed' });
    return { runId: result!.runId, testerId: result!.testerId, dueDate: result!.dueDate };
  }
}

/** Results per run and the estimate of what is untested; with a person only their cases. */
async function loadAggregates(
  db: Db,
  runIds: number[],
  userId?: number,
): Promise<Map<number, RunAggregate>> {
  const aggregates = new Map<number, RunAggregate>();
  if (runIds.length === 0) return aggregates;
  // A person's cases: assigned to them, else in a run they test.
  const mine =
    userId === undefined
      ? {}
      : { OR: [{ assigneeId: userId }, { assigneeId: null, run: { testerId: userId } }] };
  const rows = await db.runCase.groupBy({
    by: ['runId', 'status'],
    where: { runId: { in: runIds }, ...mine },
    _count: { _all: true },
    _sum: { estimateMinutes: true },
  });
  for (const row of rows) {
    const agg = aggregates.get(row.runId) ?? { counts: emptyCounts(), minutes: 0 };
    agg.counts[row.status as ResultStatus] = row._count._all;
    if (row.status === 'untested') agg.minutes = row._sum.estimateMinutes ?? 0;
    aggregates.set(row.runId, agg);
  }
  return aggregates;
}
