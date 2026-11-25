import { Injectable } from '@nestjs/common';
import type { Prisma } from '@tmt/database';
import {
  EMPTY_LIBRARY,
  envKey,
  libraryFromDimensions,
  renameInEntries,
  renameInLibrary,
  renameInSummaryView,
  renameInTemplate,
  respellEntries,
  summaryViewConfigSchema,
  unlistedValues,
  type DeviceLibrary,
  type DeviceLibraryDTO,
  type DeviceLibraryInput,
  type EnvDimension,
  type EnvEntryDTO,
  type MapUnlistedInput,
  type RenameEnvInput,
  type RenameLibraryResultDTO,
  type UnlistedValuesDTO,
  type UpdatedRunsDTO,
} from '@tmt/shared';
import { conflict, notFound, unprocessable } from '../../common/errors/app.exception.js';
import type { AuthUser, ProjectContext } from '../../common/types/auth.js';
import { PrismaService, type Db, type Tx } from '../../prisma/prisma.service.js';
import { ActivityService } from '../activity/activity.service.js';
import { envInput, envOf } from '../execution/execution.mapper.js';

/** Old environment lists stored on the project (read only, to build the library once). */
export function dimensionsOf(raw: unknown): EnvDimension[] {
  return Array.isArray(raw) ? (raw as EnvDimension[]) : [];
}

/** The library stored on the project is written by this service only, so the shape is trusted. */
export function libraryOfRow(row: { deviceLibrary: unknown; envDimensions: unknown }): {
  library: DeviceLibrary;
  built: boolean;
} {
  if (row.deviceLibrary && typeof row.deviceLibrary === 'object')
    return { library: row.deviceLibrary as DeviceLibrary, built: false };
  const dims = dimensionsOf(row.envDimensions);
  return { library: dims.length ? libraryFromDimensions(dims) : EMPTY_LIBRARY, built: true };
}

const LONG_TX = { timeout: 60_000, maxWait: 10_000 } as const;

/**
 * The device library: a tree of typed items behind the run environment labels (Type → Unit model →
 * SW ID, Platform → Mobile → OS ver …). Saving a run gives its values the library's spelling;
 * values typed outside the library are kept as typed and listed for a lead to add or map.
 */
@Injectable()
export class DimensionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activity: ActivityService,
  ) {}

  /** The library of a project (built from the old lists on first use). */
  async libraryOf(db: Db, projectId: number): Promise<DeviceLibrary> {
    const row = await db.project.findUniqueOrThrow({
      where: { id: projectId },
      select: { deviceLibrary: true, envDimensions: true },
    });
    const { library, built } = libraryOfRow(row);
    if (built && library.types.length > 0) await this.save(db, projectId, library);
    return library;
  }

  get(projectId: number): Promise<DeviceLibraryDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await this.lock(tx, projectId);
      return this.libraryOf(tx, projectId);
    });
  }

  async replace(
    ctx: ProjectContext,
    me: AuthUser,
    input: DeviceLibraryInput,
  ): Promise<DeviceLibraryDTO> {
    await this.prisma.db.$transaction(async (tx) => {
      await this.lock(tx, ctx.id);
      await this.save(tx, ctx.id, input);
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'project',
        entityId: ctx.id,
        action: 'updated',
        summary: `Changed the device library (${input.types.length} types, ${input.items.length} items)`,
      });
    });
    return input;
  }

  /**
   * Environment of a run to be saved, respelled to the library (nothing is added).
   * Call inside the transaction that saves the run.
   */
  async canonicalize(tx: Tx, projectId: number, entries: readonly EnvEntryDTO[]) {
    if (entries.length === 0) return [];
    const library = await this.libraryOf(tx, projectId);
    return respellEntries(entries, library).entries;
  }

  /** Values used in runs that are not in the library. */
  async unlisted(projectId: number): Promise<UnlistedValuesDTO> {
    const library = await this.get(projectId);
    const runs = await this.prisma.db.testRun.findMany({
      where: { plan: { projectId } },
      select: { environment: true },
    });
    return { values: unlistedValues(library, runs.map(envOf)) };
  }

  /** Respells one value of one label in every run (used to map an unlisted value onto a listed one). */
  async map(ctx: ProjectContext, me: AuthUser, input: MapUnlistedInput): Promise<UpdatedRunsDTO> {
    const to = input.to.trim().replace(/\s+/g, ' ');
    return this.prisma.db.$transaction(async (tx) => {
      await this.lock(tx, ctx.id);
      let updatedRuns = 0;
      for (const run of await this.runsOf(tx, ctx.id)) {
        let changed = false;
        const entries = envOf(run).map((e) => {
          if (envKey(e.label) !== envKey(input.label) || envKey(e.value) !== envKey(input.from))
            return e;
          changed = true;
          return { ...e, value: to };
        });
        if (!changed) continue;
        await tx.testRun.update({
          where: { id: run.id },
          data: { environment: envInput(entries) },
        });
        updatedRuns += 1;
      }
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'project',
        entityId: ctx.id,
        action: 'updated',
        summary: `Changed "${input.from}" to "${to}" (${input.label}) in ${updatedRuns} runs`,
      });
      return { updatedRuns };
    }, LONG_TX);
  }

  /** Respells the environment of every run of the project to the library. */
  async normalizeRuns(ctx: ProjectContext, me: AuthUser): Promise<UpdatedRunsDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await this.lock(tx, ctx.id);
      const library = await this.libraryOf(tx, ctx.id);
      let updatedRuns = 0;
      for (const run of await this.runsOf(tx, ctx.id)) {
        const out = respellEntries(envOf(run), library);
        if (out.changed === 0) continue;
        await tx.testRun.update({
          where: { id: run.id },
          data: { environment: envInput(out.entries) },
        });
        updatedRuns += 1;
      }
      await this.activity.log(tx, {
        projectId: ctx.id,
        userId: me.id,
        entityType: 'project',
        entityId: ctx.id,
        action: 'updated',
        summary: `Tidied run environments: ${updatedRuns} runs changed`,
      });
      return { updatedRuns };
    }, LONG_TX);
  }

  /**
   * Renames a type or a value everywhere it is stored: the library, the environment of every run,
   * the environment templates of the suites (type names only) and saved summary views.
   */
  async rename(
    ctx: ProjectContext,
    me: AuthUser,
    input: RenameEnvInput,
  ): Promise<RenameLibraryResultDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await this.lock(tx, ctx.id);
      const result = renameInLibrary(await this.libraryOf(tx, ctx.id), input);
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
      await this.save(tx, ctx.id, result.library);

      let updatedRuns = 0;
      for (const run of await this.runsOf(tx, ctx.id)) {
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
          await tx.suite.update({ where: { id: suite.id }, data: { envTemplate: out.labels } });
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
            ? `Renamed the type "${input.from}" to "${input.to.trim()}" (${updatedRuns} runs)`
            : `Renamed "${input.from}" to "${input.to.trim()}" in ${input.list} (${updatedRuns} runs)`,
      });
      return { library: result.library, updatedRuns, updatedSuites, updatedViews };
    }, LONG_TX);
  }

  private runsOf(tx: Db, projectId: number) {
    return tx.testRun.findMany({
      where: { plan: { projectId } },
      orderBy: { id: 'asc' },
      select: { id: true, environment: true },
    });
  }

  private async lock(tx: Db, projectId: number): Promise<void> {
    await tx.$queryRaw`SELECT id FROM projects WHERE id = ${projectId} FOR UPDATE`;
  }

  private async save(tx: Db, projectId: number, library: DeviceLibrary): Promise<void> {
    await tx.project.update({
      where: { id: projectId },
      data: { deviceLibrary: library as unknown as Prisma.InputJsonValue },
    });
  }
}
