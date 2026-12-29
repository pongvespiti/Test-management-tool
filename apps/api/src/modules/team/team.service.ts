import { Injectable } from '@nestjs/common';
import {
  runCanChangeHands,
  TEAM_VIEWS,
  type TeamFilters,
  type TeamLoadDTO,
  type TeamLoadQuery,
  type TeamLoadRowDTO,
  type TeamReleaseChoice,
  type TeamReleaseDTO,
  type TeamRunDTO,
  type TeamRunsDTO,
  type TeamRunsQuery,
  type TeamSelectionDTO,
  type TeamTopicsDTO,
  type TeamView,
  type UserRef,
} from '@tmt/shared';
import { unprocessable } from '../../common/errors/app.exception.js';
import type { ProjectContext } from '../../common/types/auth.js';
import { AppConfig } from '../../config/app-config.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { assignablePeople } from '../execution/assignees.js';
import { daysBetween } from '../dashboard/dashboard-extras.js';
import { addDays, localDate, startOfLocalDay } from '../reports/report-dates.js';
import { topicOf } from '../topics/topics.compute.js';
import { loadOf } from './team-load.rules.js';
import { loadProjectRuns, type ProjectRuns, type RunFacts } from './team.facts.js';
import {
  casesByAssignee,
  groupOf,
  inView,
  matches,
  releaseScope,
  sortRuns,
  topicsOf,
  type ReleaseScope,
} from './team.rules.js';

/** What every read starts from. */
interface Loaded extends ProjectRuns {
  today: string;
  releases: TeamReleaseDTO[];
  scope: ReleaseScope;
  active: ReleaseScope;
  /** Runs of the release choice. */
  inScope: RunFacts[];
}

/** The reads of the Team page. Every number comes from one record per run (`team.facts.ts`). */
@Injectable()
export class TeamService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
  ) {}

  async topics(ctx: ProjectContext, q: TeamFilters, now = new Date()): Promise<TeamTopicsDTO> {
    const loaded = await this.load(ctx.id, q.release, now);
    const { runs, inScope, releases, scope, today } = loaded;
    const filtered = inScope.filter((r) => matches(r, q));
    const matching = new Set(filtered.filter((r) => inView(r, q.view)).map((r) => r.id));
    const outside = runs.filter((r) => !scope.has(r.releaseId));
    const outsideIds = new Set(outside.map((r) => r.releaseId));
    const builds = new Map(inScope.flatMap((r) => (r.build ? [[r.build.id, r.build]] : [])));
    const completed = inScope.filter((r) => r.planStatus === 'completed');
    return {
      release: scope.choice,
      today,
      timezone: this.config.reportTimezone,
      releases,
      runsWithoutRelease: runs.filter((r) => r.releaseId === null).length,
      outside: {
        runs: outside.length,
        releases: releases
          .filter((r) => outsideIds.has(r.id))
          .map(({ id, name }) => ({ id, name })),
      },
      builds: [...builds.values()].toSorted((a, b) => a.name.localeCompare(b.name) || a.id - b.id),
      totals: groupOf(inScope, matching),
      viewCounts: Object.fromEntries(
        TEAM_VIEWS.map((view) => [view, filtered.filter((r) => inView(r, view)).length]),
      ) as Record<TeamView, number>,
      completedUntested: completed.reduce((sum, r) => sum + r.counts.untested, 0),
      suitesWithoutRuns: await this.suitesWithoutRuns(ctx.id, inScope),
      topics: topicsOf(inScope, matching),
    };
  }

  async runs(ctx: ProjectContext, q: TeamRunsQuery, now = new Date()): Promise<TeamRunsDTO> {
    const { listPageSizes, listDefaultPageSize } = this.config;
    const pageSize = q.pageSize ?? listDefaultPageSize;
    if (!listPageSizes.includes(pageSize)) {
      throw unprocessable('BAD_PAGE_SIZE', `Rows per page: ${listPageSizes.join(', ')}`);
    }
    const loaded = await this.load(ctx.id, q.release, now);
    const found = sortRuns(this.matching(loaded, q), q.sort, loaded.inScope);
    const start = (q.page - 1) * pageSize;
    return {
      today: loaded.today,
      items: found.slice(start, start + pageSize).map((r) => toRunDTO(r, loaded)),
      total: found.length,
      page: q.page,
      pageSize,
    };
  }

  /** Every matching run that can be handed out, never cut into pages. */
  async selection(
    ctx: ProjectContext,
    q: TeamFilters,
    now = new Date(),
  ): Promise<TeamSelectionDTO> {
    const loaded = await this.load(ctx.id, q.release, now);
    const { people, today } = loaded;
    const free = this.matching(loaded, q).filter(runCanChangeHands);
    const found = sortRuns(free, 'group', loaded.inScope);
    return {
      today,
      runs: found.map((r) => ({
        id: r.id,
        code: r.code,
        planId: r.planId,
        planDocNo: r.planDocNo,
        planStatus: r.planStatus,
        releaseId: r.releaseId,
        topic: r.topic,
        suite: { id: r.suite.id, name: r.suite.name },
        tester: r.tester,
        dueDate: r.dueDate,
        state: r.state,
        counts: r.counts,
        overdue: r.overdue,
        movingCases: r.movingCases,
        movingMinutes: r.movingMinutes,
        movingWithoutEstimate: r.movingWithoutEstimate,
        staying: stayingOf(r, people),
      })),
    };
  }

  async loadPerPerson(
    ctx: ProjectContext,
    q: TeamLoadQuery,
    now = new Date(),
  ): Promise<TeamLoadDTO> {
    const { runs, releases, scope, active, today, people } = await this.load(
      ctx.id,
      q.release,
      now,
    );
    const assignable = await assignablePeople(this.prisma.db, ctx.id);
    const receivers = new Set(assignable.map((u) => u.id));
    const refs = new Map<number, UserRef>([
      ...people,
      ...assignable.map((u) => [u.id, u] as const),
    ]);
    const { rows, total } = loadOf(runs, scope, active, receivers);
    const list: TeamLoadRowDTO[] = [...rows].map(([id, numbers]) => ({
      user: id === null ? null : (refs.get(id) ?? null),
      canReceive: id !== null && receivers.has(id),
      ...numbers,
    }));
    return {
      release: scope.choice,
      today,
      timezone: this.config.reportTimezone,
      releases,
      // Nobody first, then by name.
      rows: list.toSorted(
        (a, b) =>
          Number(a.user !== null) - Number(b.user !== null) ||
          (a.user?.displayName ?? '').localeCompare(b.user?.displayName ?? '') ||
          (a.user?.id ?? 0) - (b.user?.id ?? 0),
      ),
      total,
    };
  }

  private matching({ inScope }: Loaded, q: TeamFilters): RunFacts[] {
    return inScope.filter((r) => matches(r, q) && inView(r, q.view));
  }

  private async load(
    projectId: number,
    choice: TeamReleaseChoice | undefined,
    now: Date,
  ): Promise<Loaded> {
    const db = this.prisma.db;
    const tz = this.config.reportTimezone;
    const today = localDate(now, tz);
    const found = await db.release.findMany({
      where: { projectId },
      orderBy: [{ startDate: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
      select: { id: true, name: true, status: true },
    });
    if (typeof choice === 'number' && !found.some((r) => r.id === choice)) {
      throw unprocessable('BAD_RELEASE', 'The release does not belong to this project');
    }
    const activeIds = new Set(found.filter((r) => r.status === 'active').map((r) => r.id));
    const scope = releaseScope(choice, activeIds);
    const since = startOfLocalDay(addDays(today, -6), tz);
    const project = await loadProjectRuns(db, projectId, today, since);
    const perRelease = new Map<number | null, number>();
    for (const run of project.runs) {
      perRelease.set(run.releaseId, (perRelease.get(run.releaseId) ?? 0) + 1);
    }
    return {
      ...project,
      today,
      releases: found.map((r) => ({ ...r, runs: perRelease.get(r.id) ?? 0 })),
      scope,
      active: releaseScope('active', activeIds),
      inScope: project.runs.filter((r) => scope.has(r.releaseId)),
    };
  }

  private async suitesWithoutRuns(
    projectId: number,
    inScope: readonly RunFacts[],
  ): Promise<TeamTopicsDTO['suitesWithoutRuns']> {
    const used = new Set(inScope.map((r) => r.suite.id));
    const suites = await this.prisma.db.suite.findMany({
      where: { projectId, isArchived: false },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true, topic: true },
    });
    return suites
      .filter((s) => !used.has(s.id))
      .map((s) => ({ id: s.id, name: s.name, topic: topicOf(s) }));
  }
}

function toRunDTO(run: RunFacts, { people, releases, today }: Loaded): TeamRunDTO {
  const release = releases.find((r) => r.id === run.releaseId);
  return {
    id: run.id,
    code: run.code,
    scenario: run.scenario,
    planId: run.planId,
    planDocNo: run.planDocNo,
    planStatus: run.planStatus,
    tester: run.tester,
    build: run.build,
    dueDate: run.dueDate,
    overdue: run.overdue,
    overdueDays: run.overdue ? daysBetween(run.dueDate!, today) : 0,
    counts: run.counts,
    total: run.total,
    remainingEstimateMinutes: run.remainingMinutes,
    runCounts: run.counts,
    runTotal: run.total,
    state: run.state,
    release: release ? { id: release.id, name: release.name } : null,
    suite: { id: run.suite.id, name: run.suite.name, prefix: run.suite.prefix },
    topic: run.topic,
    movingCases: run.movingCases,
    movingMinutes: run.movingMinutes,
    movingWithoutEstimate: run.movingWithoutEstimate,
    others: casesByAssignee(run, people, (c) => c.assigneeId !== run.testerId),
    staying: stayingOf(run, people),
  };
}

const stayingOf = (run: RunFacts, people: ProjectRuns['people']) =>
  casesByAssignee(run, people, (c) => c.status === 'untested');
