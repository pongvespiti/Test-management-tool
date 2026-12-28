import { Injectable } from '@nestjs/common';
import {
  serverValueHistoryValues,
  type CatalogServerSupportDTO,
  type CatalogServerValueDTO,
  type CatalogStaleServerValueDTO,
  type SaveServerValuesInput,
  type ServerChangeInput,
} from '@tmt/shared';
import { groupBy } from '../../common/lists/group-by.js';
import { chunked } from '../../common/lists/chunked.js';
import type { AuthUser } from '../../common/types/auth.js';
import { PrismaService, type Tx } from '../../prisma/prisma.service.js';
import { LONG_TX } from '../library/library.errors.js';
import { serverValueSubject, type CatalogChangeRow } from './catalog-change-rows.js';
import { CatalogHistoryService } from './catalog-history.service.js';
import {
  assertKnown,
  assertWritable,
  plannedServerChanges,
  staleChanges,
  unique,
  valueKey,
  versionIdOf,
  type PlannedServerChange,
  type ServerSaveFacts,
} from './catalog-server-values-rules.js';
import { toServerFeatureRefDTO, toServerValueDTO } from './catalog-server.mapper.js';
import {
  loadFeaturesInUse,
  loadLastServerChanges,
  loadServerClasses,
  loadServerValues,
  loadValuesOf,
} from './catalog-server.queries.js';
import { serverValuesChanged } from './catalog.errors.js';
import { lockAppVersions, lockClassRows, lockServerFeatures } from './catalog.queries.js';

/** For which classes and markets a server feature is on, and since which app version. */
@Injectable()
export class CatalogServerValuesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly history: CatalogHistoryService,
  ) {}

  /** The stored values of every model; what they mean is worked out by the shared rules. */
  async list(): Promise<CatalogServerSupportDTO> {
    const { db } = this.prisma;
    const [features, models, values] = await Promise.all([
      loadFeaturesInUse(db),
      db.catalogModel.findMany({
        select: { id: true, classes: { select: { id: true } } },
        orderBy: { refNo: 'asc' },
      }),
      loadServerValues(db),
    ]);
    const ofClass = groupBy(values, (v) => v.classId);
    return {
      features: features.map(toServerFeatureRefDTO),
      models: models.map((model) => ({
        modelId: model.id,
        values: model.classes.flatMap((c) => (ofClass.get(c.id) ?? []).map(toServerValueDTO)),
      })),
    };
  }

  /**
   * All changes or none. The checks come in this order, each over all changes: what is gone, stale
   * values, then, for those that write something, what is retired, the market and the version.
   * Answers with the values of the classes named, of all features in use.
   */
  async save(
    me: AuthUser,
    { changes, reason }: SaveServerValuesInput,
  ): Promise<CatalogServerValueDTO[]> {
    const classIds = unique(changes.map((c) => c.classId));
    return this.prisma.db.$transaction(async (tx) => {
      await lockServerFeatures(tx);
      await lockAppVersions(tx);
      const facts = await lockFacts(tx, changes);
      assertKnown(changes, facts);
      const stale = staleChanges(changes, facts);
      if (stale.length > 0) throw serverValuesChanged(await staleDetails(tx, stale, facts));
      const planned = plannedServerChanges(changes, facts);
      assertWritable(planned);
      const [first, ...others] = planned.map((p) => historyRow(p, reason));
      if (first) {
        await write(tx, me.id, planned);
        await this.history.recordChange(tx, me.id, summaryOf(planned), [first, ...others]);
      }
      return (await loadServerValues(tx, classIds)).map(toServerValueDTO);
    }, LONG_TX);
  }
}

/** Locks the classes of a save with their models, and reads what it needs. */
async function lockFacts(
  tx: Tx,
  changes: SaveServerValuesInput['changes'],
): Promise<ServerSaveFacts> {
  const classIds = unique(changes.map((c) => c.classId));
  const featureIds = unique(changes.map((c) => c.featureId));
  const versionIds = unique(changes.map(versionIdOf)).filter((id) => id !== null);
  await lockClassRows(tx, classIds);
  const classes = await loadServerClasses(tx, classIds);
  const features = await tx.catalogServerFeature.findMany({ where: { id: { in: featureIds } } });
  const versions = await tx.appVersion.findMany({ where: { id: { in: versionIds } } });
  const values = await loadValuesOf(tx, classIds, featureIds);
  return {
    classes: new Map(classes.map((c) => [c.id, c])),
    features: new Map(features.map((f) => [f.id, f])),
    versions: new Map(versions.map((v) => [v.id, v])),
    values: new Map(values.map((v) => [valueKey(v), v])),
  };
}

/** What is stored now, and who changed it last and when, also when it was cleared. */
async function staleDetails(
  tx: Tx,
  stale: readonly ServerChangeInput[],
  { classes, features, values }: ServerSaveFacts,
): Promise<CatalogStaleServerValueDTO[]> {
  const last = new Map(
    (
      await loadLastServerChanges(
        tx,
        unique(stale.map((c) => c.classId)),
        unique(stale.map((c) => c.featureId)),
      )
    ).map((change) => [valueKey(change), change]),
  );
  return stale.map((change) => {
    const { classId, featureId, market } = change;
    const cls = classes.get(classId)!;
    const value = values.get(valueKey(change)) ?? null;
    const newest = last.get(valueKey(change));
    return {
      classId,
      classCode: cls.code,
      featureId,
      featureName: features.get(featureId)!.name,
      market,
      value: value && toServerValueDTO(value),
      changedBy: newest?.user ?? null,
      changedAt: (newest?.at ?? value?.updatedAt ?? cls.createdAt).toISOString(),
    };
  });
}

/** With copies of the feature, the size and the versions as they are named now. */
function historyRow(
  { change, action, cls, feature, stored, version }: PlannedServerChange,
  reason: string | undefined,
): CatalogChangeRow {
  const about = { featureName: feature.name, size: cls.size.size, market: change.market };
  const { value } = change;
  return {
    ...serverValueSubject(feature.id, cls),
    action,
    before: serverValueHistoryValues(
      about,
      stored && { enabled: stored.enabled, version: stored.fromVersion },
    ),
    after: serverValueHistoryValues(
      about,
      value.state === 'clear' ? null : { enabled: value.state === 'on', version },
    ),
    ...(reason && { reason }),
  };
}

function summaryOf(planned: readonly PlannedServerChange[]): string {
  const models = unique(planned.map((p) => p.cls.model.code));
  const features = unique(planned.map((p) => p.feature.name));
  const what = features.length === 1 ? features[0] : `${features.length} server features`;
  return `Changed ${what} of ${models.length === 1 ? models[0] : `${models.length} models`}`;
}

/** Only the values are written: model and class keep their `updatedAt`, so an open edit still saves. */
async function write(
  tx: Tx,
  userId: number,
  planned: readonly PlannedServerChange[],
): Promise<void> {
  const by = groupBy(planned, (p) => p.action);
  const next = ({ change, version }: PlannedServerChange) => ({
    enabled: change.value.state === 'on',
    fromVersionId: version?.id ?? null,
    updatedById: userId,
  });
  for (const part of chunked(by.get('deleted') ?? [])) {
    await tx.catalogServerEnablement.deleteMany({
      where: { id: { in: part.map((p) => p.stored!.id) } },
    });
  }
  const updated = groupBy(by.get('updated') ?? [], (p) => JSON.stringify(next(p)));
  for (const same of updated.values()) {
    for (const part of chunked(same)) {
      await tx.catalogServerEnablement.updateMany({
        where: { id: { in: part.map((p) => p.stored!.id) } },
        data: next(part[0]!),
      });
    }
  }
  for (const part of chunked(by.get('created') ?? [])) {
    await tx.catalogServerEnablement.createMany({
      data: part.map((p) => ({
        classId: p.change.classId,
        featureId: p.change.featureId,
        market: p.change.market,
        createdById: userId,
        ...next(p),
      })),
    });
  }
}
