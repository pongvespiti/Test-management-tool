import { Injectable } from '@nestjs/common';
import {
  appVersionEditNeedsReason,
  appVersionHistoryChanges,
  appVersionHistoryValues,
  appVersionRetiredChange,
  appVersionSortKey,
  releaseDateBlockers,
  type AppVersionDTO,
  type CreateAppVersionInput,
  type UpdateAppVersionInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { dateOnly, parseDateOnly } from '../../common/users/user-refs.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { toAppVersionDTO, versionModels, versionValues } from './app-version.mapper.js';
import { loadVersion, VERSION_INCLUDE } from './app-version.queries.js';
import {
  createdRow,
  deletedRow,
  versionSubject,
  type CatalogChangeRow,
} from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { assertVersionUnused } from './catalog-usage.js';
import {
  recordChanged,
  targetReasonRequired,
  versionRetired,
  versionSupported,
  versionTaken,
} from './catalog.errors.js';
import { lockAppVersions } from './catalog.queries.js';

/** The versions of the app. Every write takes `lockAppVersions` first and leaves a history row. */
@Injectable()
export class AppVersionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** All versions, the oldest first, retired ones included. */
  async list(): Promise<AppVersionDTO[]> {
    const rows = await this.prisma.db.appVersion.findMany({
      include: VERSION_INCLUDE,
      orderBy: { sortKey: 'asc' },
    });
    return rows.map(toAppVersionDTO);
  }

  async create(me: AuthUser, input: CreateAppVersionInput): Promise<AppVersionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockAppVersions(tx);
      const sortKey = appVersionSortKey(input.name);
      await assertNameFree(tx, sortKey);
      const row = await tx.appVersion.create({
        data: {
          name: input.name,
          sortKey,
          targetOn: parseDateOnly(input.targetOn)!,
          releasedOn: parseDateOnly(input.releasedOn),
          note: input.note ?? null,
          createdById: me.id,
          updatedById: me.id,
        },
        include: VERSION_INCLUDE,
      });
      await this.history.recordChange(tx, me.id, `Added app version ${row.name}`, [
        createdRow(versionSubject(row), appVersionHistoryValues(versionValues(row))),
      ]);
      return toAppVersionDTO(row);
    });
  }

  /** Changes the values sent, a new planned date with a reason; no change writes nothing. */
  async update(
    me: AuthUser,
    id: number,
    { updatedAt, reason, ...next }: UpdateAppVersionInput,
  ): Promise<AppVersionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockAppVersions(tx);
      const row = await loadVersion(tx, id);
      if (row.updatedAt.getTime() !== Date.parse(updatedAt)) {
        throw recordChanged(row.updatedBy, row.updatedAt);
      }
      if (row.retiredAt) throw versionRetired(row.name);
      const sortKey = next.name === undefined ? undefined : appVersionSortKey(next.name);
      if (sortKey !== undefined && sortKey !== row.sortKey) await assertNameFree(tx, sortKey);
      const blockers = releaseDateBlockers(
        dateOnly(row.releasedOn),
        next.releasedOn,
        versionModels(row.sinceSupports),
      );
      if (blockers.length > 0) throw versionSupported(row.name, blockers);
      if (!reason && appVersionEditNeedsReason(dateOnly(row.targetOn)!, next.targetOn)) {
        throw targetReasonRequired();
      }
      const [first, ...others] = appVersionHistoryChanges(versionValues(row), next).map(
        (change): CatalogChangeRow => ({
          ...versionSubject(row),
          action: 'updated',
          ...change,
          ...(reason && { reason }),
        }),
      );
      if (!first) return toAppVersionDTO(row);
      await tx.appVersion.update({
        where: { id },
        data: {
          name: next.name,
          sortKey,
          targetOn: parseDateOnly(next.targetOn) ?? undefined,
          releasedOn: parseDateOnly(next.releasedOn),
          note: next.note,
          updatedById: me.id,
        },
      });
      const summary =
        next.name === undefined || next.name === row.name
          ? `Changed app version ${row.name}`
          : `Renamed app version ${row.name} to ${next.name}`;
      await this.history.recordChange(tx, me.id, summary, [first, ...others]);
      return toAppVersionDTO(await loadVersion(tx, id));
    });
  }

  /** A retired version is offered for no new plan; what names it keeps it. */
  async setRetired(me: AuthUser, id: number, retired: boolean): Promise<AppVersionDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockAppVersions(tx);
      const row = await loadVersion(tx, id);
      if ((row.retiredAt !== null) === retired) return toAppVersionDTO(row);
      await tx.appVersion.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} app version ${row.name}`;
      await this.history.recordChange(tx, me.id, summary, [
        {
          ...versionSubject(row),
          action: retired ? 'retired' : 'restored',
          ...appVersionRetiredChange(row.name, retired),
        },
      ]);
      return toAppVersionDTO(await loadVersion(tx, id));
    });
  }

  /** Deletes a version that nothing uses; its history stays. */
  async remove(me: AuthUser, id: number): Promise<void> {
    await this.prisma.db.$transaction(async (tx) => {
      await lockAppVersions(tx);
      const row = await loadVersion(tx, id);
      assertVersionUnused(row);
      await this.history.recordChange(tx, me.id, `Deleted app version ${row.name}`, [
        deletedRow(versionSubject(row), appVersionHistoryValues(versionValues(row))),
      ]);
      await tx.appVersion.delete({ where: { id } });
    });
  }
}

/** `1.1` and `1.1.0` are one version: the key says so. Only under `lockAppVersions`. */
async function assertNameFree(tx: Tx, sortKey: string): Promise<void> {
  const taken = await tx.appVersion.findUnique({ where: { sortKey } });
  if (!taken) return;
  const { id, name, retiredAt } = taken;
  throw versionTaken({ id, name, retired: retiredAt !== null });
}
