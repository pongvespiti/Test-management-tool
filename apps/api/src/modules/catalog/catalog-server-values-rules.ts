/** The checks of a save of server values that read nothing, in the order they are reported. */
import type { AppVersion, CatalogServerFeature } from '@tmt/database';
import {
  serverValueAction,
  type CatalogServerRefusedDetails,
  type SaveServerValuesInput,
  type ServerChangeInput,
} from '@tmt/shared';
import type { ServerClassRow, ServerValueRow } from './catalog-server.queries.js';
import {
  badAppVersion,
  classNotFound,
  classRetired,
  modelRetired,
  serverFeatureNotFound,
  serverFeatureRetired,
  serverMarketUnknown,
  versionRetired,
} from './catalog.errors.js';

/** What a save works with, read under its locks. */
export interface ServerSaveFacts {
  classes: ReadonlyMap<number, ServerClassRow>;
  features: ReadonlyMap<number, CatalogServerFeature>;
  versions: ReadonlyMap<number, AppVersion>;
  /** By `valueKey`. */
  values: ReadonlyMap<string, ServerValueRow>;
}

export const valueKey = (v: Pick<ServerChangeInput, 'classId' | 'featureId' | 'market'>) =>
  `${v.classId}:${v.featureId}:${v.market}`;

/** The version a change starts in; null = every version, or it is not on. */
export const versionIdOf = ({ value }: ServerChangeInput): number | null =>
  value.state === 'on' ? value.fromVersionId : null;

export const unique = <T>(items: readonly T[]): T[] => [...new Set(items)];

const names = (items: readonly { name: string }[]) => unique(items.map((i) => i.name)).join(', ');

/** Everything a change names must exist. */
export function assertKnown(
  changes: SaveServerValuesInput['changes'],
  { classes, features, versions }: ServerSaveFacts,
): void {
  const classIds = unique(changes.map((c) => c.classId)).filter((id) => !classes.has(id));
  const featureIds = unique(changes.map((c) => c.featureId)).filter((id) => !features.has(id));
  const gone: CatalogServerRefusedDetails = {
    ...(classIds.length > 0 && { classIds }),
    ...(featureIds.length > 0 && { featureIds }),
  };
  if (classIds.length > 0) throw classNotFound(gone);
  if (featureIds.length > 0) throw serverFeatureNotFound(gone);
  const versionIds = unique(changes.map(versionIdOf)).filter(
    (id): id is number => id !== null && !versions.has(id),
  );
  if (versionIds.length > 0) throw badAppVersion({ versionIds });
}

/** The changes whose value is not the one the person saw (null = they saw Not recorded). */
export const staleChanges = (
  changes: SaveServerValuesInput['changes'],
  { values }: ServerSaveFacts,
): ServerChangeInput[] =>
  changes.filter((c) => {
    const now = values.get(valueKey(c))?.updatedAt.getTime() ?? null;
    return now !== (c.updatedAt === null ? null : Date.parse(c.updatedAt));
  });

export interface PlannedServerChange {
  change: ServerChangeInput;
  action: 'created' | 'updated' | 'deleted';
  cls: ServerClassRow;
  feature: CatalogServerFeature;
  /** Null = Not recorded. */
  stored: ServerValueRow | null;
  /** That of the new value. */
  version: AppVersion | null;
}

/** The changes that write something; a value that is the wanted one already is left alone. */
export function plannedServerChanges(
  changes: SaveServerValuesInput['changes'],
  { classes, features, versions, values }: ServerSaveFacts,
): PlannedServerChange[] {
  return changes.flatMap((change) => {
    const stored = values.get(valueKey(change)) ?? null;
    const action = serverValueAction(
      stored && { enabled: stored.enabled, versionId: stored.fromVersionId },
      change.value,
    );
    if (!action) return [];
    const versionId = versionIdOf(change);
    return [
      {
        change,
        action,
        cls: classes.get(change.classId)!,
        feature: features.get(change.featureId)!,
        stored,
        version: versionId === null ? null : versions.get(versionId)!,
      },
    ];
  });
}

const classIdsOf = (planned: readonly PlannedServerChange[]) =>
  unique(planned.map((p) => p.cls.id));

/** Only for changes that write: what is retired stays as it is, and a model has its markets. */
export function assertWritable(planned: readonly PlannedServerChange[]): void {
  const ofRetiredModel = planned.filter((p) => p.cls.model.retiredAt !== null);
  if (ofRetiredModel.length > 0) {
    const codes = unique(ofRetiredModel.map((p) => p.cls.model.code)).join(', ');
    throw modelRetired(codes, { classIds: classIdsOf(ofRetiredModel) });
  }
  const ofRetiredClass = planned.filter((p) => p.cls.retiredAt !== null);
  if (ofRetiredClass.length > 0) {
    const codes = unique(ofRetiredClass.map((p) => p.cls.code)).join(', ');
    throw classRetired(codes, { classIds: classIdsOf(ofRetiredClass) });
  }
  const retired = planned.map((p) => p.feature).filter((f) => f.retiredAt !== null);
  if (retired.length > 0) {
    throw serverFeatureRetired(names(retired), { featureIds: unique(retired.map((f) => f.id)) });
  }
  // An exception left from a market that was taken away can still be removed.
  const elsewhere = planned.filter(
    ({ change: { market, value }, cls }) =>
      market !== '' && value.state !== 'clear' && !cls.model.markets.includes(market),
  );
  if (elsewhere.length > 0) {
    const what = unique(elsewhere.map((p) => `${p.cls.code} in ${p.change.market}`)).join(', ');
    const markets = elsewhere.map((p) => ({ classId: p.cls.id, market: p.change.market }));
    throw serverMarketUnknown(what, {
      markets: [...new Map(markets.map((m) => [`${m.classId}:${m.market}`, m])).values()],
    });
  }
  // A value that has a retired version already may keep it.
  const old = planned.filter(
    (p) => p.version?.retiredAt && p.version.id !== p.stored?.fromVersionId,
  );
  if (old.length > 0) {
    const versions = old.map((p) => p.version!);
    throw versionRetired(names(versions), { versionIds: unique(versions.map((v) => v.id)) });
  }
}
