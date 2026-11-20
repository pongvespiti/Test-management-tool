import { Injectable } from '@nestjs/common';
import type { Prisma } from '@tmt/database';
import {
  canonicalizeEnvironment,
  renameInDimensions,
  renameInEntries,
  renameInSummaryView,
  renameInTemplate,
  summaryViewConfigSchema,
  type EnvDimension,
  type RenameEnvInput,
  type RenameEnvResultDTO,
  type EnvDimensionsDTO,
  type EnvDimensionsInput,
  type EnvEntryDTO,
  type NormalizeRunsResultDTO,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { PrismaService, type Db, type Tx } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { envInput, envOf } from '../execution/execution.mapper.js';

/** Value sets stored on the project are written by this service only, so the shape is trusted. */
export function dimensionsOf(raw: unknown): EnvDimension[] {
  return Array.isArray(raw) ? (raw as EnvDimension[]) : [];
}

/**
 * Lists of values behind the run environment labels (Platform, OS ver, Unit model …). Saving a run
 * gives its values the spelling of the lists and adds the ones that are new, so the summary can
 * group and filter by them.
 */
@Injectable()
export class DimensionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  async get(projectId: number): Promise<EnvDimensionsDTO> {
    const row = await this.prisma.db.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { envDimensions: true },
    });
    return { dimensions: dimensionsOf(row.envDimensions) };
  }

  async replace(
    ctx: ProjectContext,
    me: AuthUser,
    input: EnvDimensionsInput,
  ): Promise<EnvDimensionsDTO> {
    await this.prisma.db.$transaction(async (tx) => {
      await tx.project.update({
        where: { id: ctx.id },
        data: { envDimensions: input.dimensions as unknown as Prisma.InputJsonValue },
      });
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'project',
        entityId: ctx.id,
        action: 'updated',
        summary: `Changed the environment lists (${input.dimensions.length} lists)`,
      });
    });
    return { dimensions: input.dimensions };
  }

  /**
   * Environment of a run to be saved, respelled to the lists; new values are added to the lists.
   * Call inside the transaction that saves the run (the project row is locked meanwhile).
   */
  async canonicalize(tx: Tx, projectId: number, entries: readonly EnvEntryDTO[]) {
    const dims = await this.lock(tx, projectId);
    if (dims.length === 0 || entries.length === 0) return entries.map((e) => ({ ...e }));
    const out = canonicalizeEnvironment(entries, dims);
    if (out.added > 0) await this.save(tx, projectId, out.dimensions);
    return out.entries;
  }

  /** Respells the environment of every run of the project and fills the lists from them. */
  async normalizeRuns(ctx: ProjectContext, me: AuthUser): Promise<NormalizeRunsResultDTO> {
    return this.prisma.db.$transaction(
      async (tx) => {
        let dims = await this.lock(tx, ctx.id);
        const runs = await tx.testRun.findMany({
          where: { plan: { projectId: ctx.id } },
          orderBy: { id: 'asc' },
          select: { id: true, environment: true },
        });
        let updatedRuns = 0;
        let addedValues = 0;
        for (const run of runs) {
          const before = envOf(run);
          const out = canonicalizeEnvironment(before, dims);
          dims = out.dimensions;
          addedValues += out.added;
          if (out.changed > 0) {
            await tx.testRun.update({
              where: { id: run.id },
              data: { environment: envInput(out.entries) },
            });
            updatedRuns += 1;
          }
        }
        if (addedValues > 0) await this.save(tx, ctx.id, dims);
        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'project',
          entityId: ctx.id,
          action: 'updated',
          summary: `Tidied run environments: ${updatedRuns} runs changed, ${addedValues} values added to the lists`,
        });
        return { updatedRuns, addedValues };
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
  }

  /**
   * Renames a list or a value everywhere it is stored: the lists, the environment of every run,
   * the environment templates of the suites (list names only) and saved summary views.
   */
  async rename(
    ctx: ProjectContext,
    me: AuthUser,
    input: RenameEnvInput,
  ): Promise<RenameEnvResultDTO> {
    return this.prisma.db.$transaction(
      async (tx) => {
        const result = renameInDimensions(await this.lock(tx, ctx.id), input);
        if ('error' in result) {
          switch (result.error) {
            case 'LIST_NOT_FOUND':
              throw notFound('Environment list', 'ENV_LIST_NOT_FOUND');
            case 'VALUE_NOT_FOUND':
              throw notFound('Environment value', 'ENV_VALUE_NOT_FOUND');
            case 'NAME_TAKEN':
              throw conflict('ENV_NAME_TAKEN', `"${input.to.trim()}" is already used`);
            case 'SAME_NAME':
              throw unprocessable('ENV_SAME_NAME', 'The new name is the same as the old one');
          }
        }
        await this.save(tx, ctx.id, result.dimensions);

        let updatedRuns = 0;
        const runs = await tx.testRun.findMany({
          where: { plan: { projectId: ctx.id } },
          orderBy: { id: 'asc' },
          select: { id: true, environment: true },
        });
        for (const run of runs) {
          const out = renameInEntries(envOf(run), input);
          if (!out.changed) continue;
          await tx.testRun.update({
            where: { id: run.id },
            data: { environment: envInput(out.entries) },
          });
          updatedRuns += 1;
        }

        let updatedSuites = 0;
        if (input.kind === 'list') {
          const suites = await tx.suite.findMany({
            where: { projectId: ctx.id },
            select: { id: true, envTemplate: true },
          });
          for (const suite of suites) {
            const labels = Array.isArray(suite.envTemplate) ? (suite.envTemplate as string[]) : [];
            const out = renameInTemplate(labels, input);
            if (!out.changed) continue;
            await tx.suite.update({
              where: { id: suite.id },
              data: { envTemplate: out.labels },
            });
            updatedSuites += 1;
          }
        }

        let updatedViews = 0;
        const views = await tx.savedView.findMany({
          where: { projectId: ctx.id },
          select: { id: true, config: true },
        });
        for (const view of views) {
          const parsed = summaryViewConfigSchema.safeParse(view.config);
          if (!parsed.success) continue;
          const out = renameInSummaryView(parsed.data, input);
          if (!out.changed) continue;
          await tx.savedView.update({
            where: { id: view.id },
            data: { config: out.config as unknown as Prisma.InputJsonValue },
          });
          updatedViews += 1;
        }

        await this.activity.log(tx, {
          projectId: ctx.id,
          userId: me.id,
          entityType: 'project',
          entityId: ctx.id,
          action: 'updated',
          summary:
            input.kind === 'list'
              ? `Renamed the environment list "${input.from}" to "${input.to.trim()}" (${updatedRuns} runs)`
              : `Renamed "${input.from}" to "${input.to.trim()}" in the list ${input.list} (${updatedRuns} runs)`,
        });
        return { dimensions: result.dimensions, updatedRuns, updatedSuites, updatedViews };
      },
      { timeout: 60_000, maxWait: 10_000 },
    );
  }

  private async lock(tx: Db, projectId: number): Promise<EnvDimension[]> {
    const rows = await tx.$queryRaw<{ env: unknown }[]>`
      SELECT env_dimensions AS env FROM projects WHERE id = ${projectId} FOR UPDATE`;
    return dimensionsOf(rows[0]?.env);
  }

  private async save(tx: Db, projectId: number, dims: EnvDimension[]): Promise<void> {
    await tx.project.update({
      where: { id: projectId },
      data: { envDimensions: dims as unknown as Prisma.InputJsonValue },
    });
  }
}
