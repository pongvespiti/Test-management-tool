import { Injectable } from '@nestjs/common';
import { roleAtLeast, type CreateTimeEntryInput, type TimeEntryDTO } from '@tmt/shared';
import { forbidden, notFound } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { loadUserRefs, parseDateOnly } from '../../common/users/user-refs.js';
import { AppConfig } from '../../config/app-config.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { localDate } from '../reports/report-dates.js';
import { toTimeEntryDTO } from './execution.mapper.js';
import { assertPlanEditable, getRunInProject, lockEditablePlan } from './execution.queries.js';

/** Time spent on a run outside its cases (set-up, other work), logged by hand. */
@Injectable()
export class TimeEntriesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: AppConfig,
    private readonly activity: ActivityService,
  ) {}

  /** Entries of the run, newest day first. */
  async list(projectId: number, runId: number): Promise<TimeEntryDTO[]> {
    const db = this.prisma.db;
    await getRunInProject(db, projectId, runId);
    const rows = await db.runTimeEntry.findMany({
      where: { runId },
      orderBy: [{ workedOn: 'desc' }, { id: 'desc' }],
    });
    const users = await loadUserRefs(
      db,
      rows.map((r) => r.userId),
    );
    return rows.map((r) => toTimeEntryDTO(r, users));
  }

  /** Logs minutes against the run; the day defaults to today in the report time zone. */
  async create(
    ctx: ProjectContext,
    me: AuthUser,
    runId: number,
    input: CreateTimeEntryInput,
    now = new Date(),
  ): Promise<TimeEntryDTO> {
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    assertPlanEditable(plan);
    const day = input.date ?? localDate(now, this.config.reportTimezone);
    const row = await db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      const created = await tx.runTimeEntry.create({
        data: {
          runId: run.id,
          userId: me.id,
          kind: input.kind,
          seconds: input.minutes * 60,
          note: input.note ?? null,
          workedOn: parseDateOnly(day)!,
        },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run',
        entityId: run.id,
        action: 'time_logged',
        summary: `Logged ${input.minutes} min (${input.kind}) in run ${run.code}`,
        data: { kind: input.kind, minutes: input.minutes, date: day },
      });
      return created;
    });
    const users = await loadUserRefs(db, [row.userId]);
    return toTimeEntryDTO(row, users);
  }

  /** The author removes their own entry; leads can remove any. */
  async remove(ctx: ProjectContext, me: AuthUser, runId: number, entryId: number): Promise<void> {
    const db = this.prisma.db;
    const { run, plan } = await getRunInProject(db, ctx.id, runId);
    const entry = await db.runTimeEntry.findFirst({ where: { id: entryId, runId } });
    if (!entry) throw notFound('Time entry', 'TIME_ENTRY_NOT_FOUND');
    if (entry.userId !== me.id && !roleAtLeast(ctx.role, 'lead')) {
      throw forbidden('Only the author or a lead can remove this entry', 'NOT_ENTRY_AUTHOR');
    }
    assertPlanEditable(plan);
    await db.$transaction(async (tx) => {
      await lockEditablePlan(tx, plan.id);
      await tx.runTimeEntry.delete({ where: { id: entry.id } });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'run',
        entityId: run.id,
        action: 'time_removed',
        summary: `Removed ${Math.round(entry.seconds / 60)} min (${entry.kind}) from run ${run.code}`,
        data: { kind: entry.kind, minutes: Math.round(entry.seconds / 60) },
      });
    });
  }
}
