import { Injectable } from '@nestjs/common';
import {
  nextServerFeatureOrder,
  serverFeatureHistoryChanges,
  serverFeatureHistoryValues,
  serverFeatureKey,
  serverFeatureRetiredChange,
  type CatalogServerFeatureDTO,
  type CreateServerFeatureInput,
  type UpdateServerFeatureInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import {
  createdRow,
  deletedRow,
  serverFeatureSubject,
  type CatalogChangeRow,
} from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { toServerFeatureDTO } from './catalog-server.mapper.js';
import {
  findServerFeature,
  loadServerFeatures,
  type ServerFeatureRow,
} from './catalog-server.queries.js';
import { assertServerFeatureUnused } from './catalog-usage.js';
import {
  recordChanged,
  serverFeatureNotFound,
  serverFeatureRetired,
  serverFeatureTaken,
} from './catalog.errors.js';
import { lockServerFeatures } from './catalog.queries.js';

/** The list of features that the server switches on. */
@Injectable()
export class CatalogServerFeaturesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** All of them, retired ones included. */
  async list(): Promise<CatalogServerFeatureDTO[]> {
    return (await loadServerFeatures(this.prisma.db)).map(toServerFeatureDTO);
  }

  /** A new feature goes to the end. */
  async create(me: AuthUser, input: CreateServerFeatureInput): Promise<CatalogServerFeatureDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockServerFeatures(tx);
      const all = await loadServerFeatures(tx);
      const nameKey = serverFeatureKey(input.name);
      assertNameFree(all, nameKey);
      const sortOrder = nextServerFeatureOrder(all);
      const { id } = await tx.catalogServerFeature.create({
        data: { ...input, nameKey, sortOrder, createdById: me.id, updatedById: me.id },
      });
      await this.history.recordChange(tx, me.id, `Added server feature ${input.name}`, [
        createdRow(serverFeatureSubject({ id }), serverFeatureHistoryValues(input)),
      ]);
      return this.read(tx, id);
    });
  }

  /** The names of a feature in use. */
  async update(
    me: AuthUser,
    id: number,
    { updatedAt, ...names }: UpdateServerFeatureInput,
  ): Promise<CatalogServerFeatureDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockServerFeatures(tx);
      const all = await loadServerFeatures(tx);
      const feature = all.find((f) => f.id === id);
      if (!feature) throw serverFeatureNotFound();
      if (feature.updatedAt.getTime() !== Date.parse(updatedAt)) {
        throw recordChanged(feature.updatedBy, feature.updatedAt);
      }
      if (feature.retiredAt) throw serverFeatureRetired(feature.name);
      const name = names.name ?? feature.name;
      const nameKey = serverFeatureKey(name);
      assertNameFree(all, nameKey, id);
      const subject = serverFeatureSubject(feature);
      const [first, ...others] = serverFeatureHistoryChanges(feature, names).map(
        (change): CatalogChangeRow => ({ ...subject, action: 'updated', ...change }),
      );
      if (!first) return toServerFeatureDTO(feature);
      await tx.catalogServerFeature.update({
        where: { id },
        data: { ...names, nameKey, updatedById: me.id },
      });
      await this.history.recordChange(tx, me.id, `Changed server feature ${name}`, [
        first,
        ...others,
      ]);
      return this.read(tx, id);
    });
  }

  /** A retired feature leaves every page and pick list; its values come back with Restore. */
  async setRetired(
    me: AuthUser,
    id: number,
    retired: boolean,
    reason?: string,
  ): Promise<CatalogServerFeatureDTO> {
    return this.prisma.db.$transaction(async (tx) => {
      await lockServerFeatures(tx);
      const feature = await this.load(tx, id);
      if ((feature.retiredAt !== null) === retired) return toServerFeatureDTO(feature);
      await tx.catalogServerFeature.update({
        where: { id },
        data: { retiredAt: retired ? new Date() : null, updatedById: me.id },
      });
      const summary = `${retired ? 'Retired' : 'Restored'} server feature ${feature.name}`;
      await this.history.recordChange(tx, me.id, summary, [
        {
          ...serverFeatureSubject(feature),
          action: retired ? 'retired' : 'restored',
          ...serverFeatureRetiredChange(feature.name, retired),
          ...(reason && { reason }),
        },
      ]);
      return this.read(tx, id);
    });
  }

  /** Deletes a feature that no value names; its history stays. */
  async remove(me: AuthUser, id: number): Promise<void> {
    await this.prisma.db.$transaction(async (tx) => {
      await lockServerFeatures(tx);
      const feature = await this.load(tx, id);
      assertServerFeatureUnused(feature);
      await this.history.recordChange(tx, me.id, `Deleted server feature ${feature.name}`, [
        deletedRow(serverFeatureSubject(feature), serverFeatureHistoryValues(feature)),
      ]);
      await tx.catalogServerFeature.delete({ where: { id } });
    });
  }

  private async load(tx: Tx, id: number): Promise<ServerFeatureRow> {
    const feature = await findServerFeature(tx, id);
    if (!feature) throw serverFeatureNotFound();
    return feature;
  }

  private async read(tx: Tx, id: number): Promise<CatalogServerFeatureDTO> {
    return toServerFeatureDTO(await this.load(tx, id));
  }
}

function assertNameFree(all: readonly ServerFeatureRow[], nameKey: string, ownId?: number): void {
  const taken = all.find((f) => f.nameKey === nameKey && f.id !== ownId);
  if (taken) {
    const { id, name, retiredAt } = taken;
    throw serverFeatureTaken({ id, name, retired: retiredAt !== null });
  }
}
