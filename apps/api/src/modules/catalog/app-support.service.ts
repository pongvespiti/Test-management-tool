import { Injectable } from '@nestjs/common';
import type { AppVersion } from '@tmt/database';
import {
  appSupportHistoryValues,
  CATALOG_APP_NOT_SET,
  type AppSupportState,
  type CatalogModelDTO,
  type SetAppSupportInput,
} from '@tmt/shared';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import {
  assertAllowed,
  plannedChanges,
  staleModels,
  type PlannedChange,
} from './app-support-rules.js';
import { loadStaleAppSupports, loadSupportModels } from './app-support.queries.js';
import { supportVersion } from './app-version.mapper.js';
import { appSupportSubject, type CatalogChangeRow } from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import { appSupportChanged, badAppVersion, modelNotFound, modelRetired } from './catalog.errors.js';
import { toCatalogModelDTO } from './catalog.mapper.js';
import { lockAppVersions, lockModels, MODEL_ROW_INCLUDE } from './catalog.queries.js';

/** Whether the app supports a model, and in which version it is planned. */
@Injectable()
export class AppSupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /**
   * One target for the models named, all or none. The checks come in this order, each over all
   * models: a model that is gone, the version, stale models, retired models, then, for those that
   * change, the version and the reason. A model at the target already is left alone.
   */
  async save(me: AuthUser, input: SetAppSupportInput): Promise<CatalogModelDTO[]> {
    const { models: seen, status, versionId, reason } = input;
    const after: AppSupportState = status === CATALOG_APP_NOT_SET ? null : { status, versionId };
    const ids = seen.map((m) => m.modelId).toSorted((a, b) => a - b);
    return this.prisma.db.$transaction(async (tx) => {
      await lockAppVersions(tx);
      await lockModels(tx, ids);
      const models = await loadSupportModels(tx, ids);
      if (models.length < ids.length) throw modelNotFound();
      const version = await chosenVersion(tx, versionId);
      const stale = staleModels(models, seen);
      if (stale.length > 0) throw appSupportChanged(await loadStaleAppSupports(tx, stale));
      const retired = models.find((m) => m.retiredAt !== null);
      if (retired) throw modelRetired(retired.code);
      const changes = plannedChanges(models, after);
      assertAllowed(changes, after, version, reason);
      const [first, ...others] = historyRows(changes, after, version, reason);
      if (first) {
        await write(tx, me.id, changes, after);
        const what = others.length > 0 ? `${others.length + 1} models` : first.modelCode;
        await this.history.recordChange(tx, me.id, `Changed the app support of ${what}`, [
          first,
          ...others,
        ]);
      }
      const rows = await tx.catalogModel.findMany({
        where: { id: { in: ids } },
        include: MODEL_ROW_INCLUDE,
        orderBy: { refNo: 'asc' },
      });
      return rows.map(toCatalogModelDTO);
    }, LONG_TX);
  }
}

async function chosenVersion(tx: Tx, id: number | null): Promise<AppVersion | null> {
  if (id === null) return null;
  const version = await tx.appVersion.findUnique({ where: { id } });
  if (!version) throw badAppVersion();
  return version;
}

/** One row for each model that changes, with copies of the versions as they are named now. */
function historyRows(
  changes: readonly PlannedChange[],
  after: AppSupportState,
  version: AppVersion | null,
  reason: string | undefined,
): CatalogChangeRow[] {
  const next = appSupportHistoryValues(after && { status: after.status, version });
  return changes.map(({ model, action }) => {
    const { appSupport } = model;
    return {
      ...appSupportSubject(model),
      action,
      before: appSupportHistoryValues(
        appSupport && { status: appSupport.status, version: supportVersion(appSupport) },
      ),
      after: next,
      ...(reason && { reason }),
    };
  });
}

/**
 * Not set removes the records; every other target is one set of values for all of them. Only the
 * app support is written: the model keeps its `updatedAt`, so an open edit of it still saves.
 */
async function write(
  tx: Tx,
  userId: number,
  changes: readonly PlannedChange[],
  after: AppSupportState,
): Promise<void> {
  const idsWhere = (had: boolean) =>
    changes.filter((c) => (c.model.appSupport !== null) === had).map((c) => c.model.id);
  const stored = idsWhere(true);
  if (!after) {
    await tx.catalogAppSupport.deleteMany({ where: { modelId: { in: stored } } });
    return;
  }
  const { status, versionId } = after;
  const data = {
    status,
    sinceVersionId: status === 'supported' ? versionId : null,
    plannedVersionId: status === 'planned' ? versionId : null,
    updatedById: userId,
  };
  if (stored.length > 0) {
    await tx.catalogAppSupport.updateMany({ where: { modelId: { in: stored } }, data });
  }
  const fresh = idsWhere(false);
  if (fresh.length > 0) {
    await tx.catalogAppSupport.createMany({
      data: fresh.map((modelId) => ({ modelId, createdById: userId, ...data })),
    });
  }
}
