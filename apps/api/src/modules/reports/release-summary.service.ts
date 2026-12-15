import { Injectable } from '@nestjs/common';
import { Prisma } from '@tmt/database';
import {
  DEFAULT_NOT_COUNTED_STATUSES,
  countsFromRows,
  resolveReleaseGate,
  safeFileName,
  type ReleaseSummaryDTO,
  type ReportReleaseSummaryQuery,
  type StatusCounts,
} from '@tmt/shared';
import { notFound } from '../../common/errors/app.exception.js';
import { dateOnly } from '../../common/users/user-refs.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { assertReleaseInProject } from '../execution/execution.queries.js';
import { releaseSummaryOf, type SummaryDefect } from './release-summary.js';
import { releaseSummaryWorkbook } from './release-summary-xlsx.js';
import { planScopeSql } from './reports.service.js';

/**
 * Reports › Release summary: quality gate, KPIs, defects per build (found / closed / still open)
 * and by suite › section, for one release and optionally some of its builds.
 */
@Injectable()
export class ReleaseSummaryService {
  constructor(private readonly prisma: PrismaService) {}

  async summary(projectId: number, q: ReportReleaseSummaryQuery): Promise<ReleaseSummaryDTO> {
    const db = this.prisma.db;
    await assertReleaseInProject(db, projectId, q.releaseId);
    const [release, project, builds] = await Promise.all([
      db.release.findUniqueOrThrow({
        where: { id: q.releaseId },
        select: { id: true, name: true },
      }),
      db.project.findUniqueOrThrow({ where: { id: projectId }, select: { releaseGate: true } }),
      db.build.findMany({
        where: { releaseId: q.releaseId },
        orderBy: [{ builtDate: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
        select: { id: true, name: true, builtDate: true },
      }),
    ]);
    const selected = [...new Set(q.builds ?? [])];
    const ids = new Set(builds.map((b) => b.id));
    if (selected.some((id) => !ids.has(id))) throw notFound('Build', 'BUILD_NOT_FOUND');
    const [defects, progress, buildResults] = await Promise.all([
      this.defects(projectId, q.releaseId),
      this.progress(projectId, q.releaseId, selected),
      this.buildResults(selected.length > 0 ? selected : [...ids]),
    ]);
    return releaseSummaryOf({
      release,
      builds: builds.map((b) => ({ id: b.id, name: b.name, builtDate: dateOnly(b.builtDate) })),
      selectedBuildIds: selected,
      notCounted: q.exclude ?? [...DEFAULT_NOT_COUNTED_STATUSES],
      defects,
      progress,
      buildResults,
      gate: resolveReleaseGate(project.releaseGate),
    });
  }

  /** The summary as an Excel workbook (tables only). */
  async workbook(
    projectId: number,
    q: ReportReleaseSummaryQuery,
  ): Promise<{ fileName: string; buffer: Buffer }> {
    const data = await this.summary(projectId, q);
    return {
      fileName: `${safeFileName(`${data.release.name} release summary`)}.xlsx`,
      buffer: await releaseSummaryWorkbook(data),
    };
  }

  /** Defects of the release with the suite and top section of their first linked run case. */
  private async defects(projectId: number, releaseId: number): Promise<SummaryDefect[]> {
    const rows = await this.prisma.db.defect.findMany({
      where: { projectId, releaseId },
      select: {
        severity: true,
        status: true,
        foundInBuildId: true,
        fixedInBuildId: true,
        links: {
          where: { runCaseId: { not: null } },
          orderBy: { id: 'asc' },
          take: 1,
          select: {
            runCase: {
              select: { sectionPath: true, run: { select: { suite: { select: { name: true } } } } },
            },
          },
        },
      },
    });
    return rows.map(({ links, ...d }) => {
      const rc = links[0]?.runCase;
      return {
        ...d,
        source: rc ? { suite: rc.run.suite.name, section: rc.sectionPath[0] ?? null } : null,
      };
    });
  }

  /** Current results of the release's run cases (only runs of the chosen builds, if any). */
  private async progress(
    projectId: number,
    releaseId: number,
    builds: number[],
  ): Promise<StatusCounts> {
    const onBuilds =
      builds.length > 0 ? Prisma.sql`AND r.build_id IN (${Prisma.join(builds)})` : Prisma.empty;
    const rows = await this.prisma.db.$queryRaw<{ status: string; count: number }[]>`
      SELECT rc.status::text AS status, count(*)::int AS count
      FROM run_cases rc
      JOIN test_runs r ON r.id = rc.run_id
      JOIN test_plans p ON p.id = r.plan_id
      WHERE ${planScopeSql({ projectId, releaseId })} ${onBuilds}
      GROUP BY rc.status`;
    return countsFromRows(rows);
  }

  /** Latest result of each library case over the runs of each build (as By build does). */
  private async buildResults(builds: number[]): Promise<Map<number, StatusCounts>> {
    if (builds.length === 0) return new Map();
    const rows = await this.prisma.db.$queryRaw<
      { buildId: number; status: string; count: number }[]
    >`
      SELECT latest.build_id AS "buildId", latest.status, count(*)::int AS count
      FROM (
        SELECT DISTINCT ON (r.build_id, rc.test_case_id) r.build_id, rc.status::text AS status
        FROM run_cases rc
        JOIN test_runs r ON r.id = rc.run_id
        WHERE r.build_id IN (${Prisma.join(builds)}) AND rc.test_case_id IS NOT NULL
        ORDER BY r.build_id, rc.test_case_id, r.created_at DESC, r.id DESC, rc.id DESC
      ) latest
      GROUP BY latest.build_id, latest.status`;
    const byBuild = new Map<number, StatusCounts>();
    for (const id of new Set(rows.map((r) => r.buildId))) {
      byBuild.set(id, countsFromRows(rows.filter((r) => r.buildId === id)));
    }
    return byBuild;
  }
}
