/** How server features are written into the catalog history, and what the History tab counts. */
import type { CatalogHistoryEntryDTO, CatalogHistoryValues } from '../../dto';
import { appVersionSortKey } from './app-versions';
import type { CatalogValueChange } from './history';

/** `before` or `after` of a `server_value` row, with copies; null = Not recorded. */
export function serverValueHistoryValues(
  about: { featureName: string; size: number; market: string },
  value: { enabled: boolean; version: { id: number; name: string } | null } | null,
): CatalogHistoryValues | null {
  if (!value) return null;
  const { enabled, version } = value;
  const { featureName, size, market } = about;
  return {
    featureName,
    size,
    market,
    enabled,
    fromVersion: version && {
      id: version.id,
      name: version.name,
      sortKey: appVersionSortKey(version.name),
    },
  };
}

export interface ServerFeatureNames {
  name: string;
  nameTh: string | null;
}

/** All values of a `created` or `deleted` row. Not `name`, which means a function. */
export const serverFeatureHistoryValues = ({
  name,
  nameTh,
}: ServerFeatureNames): CatalogHistoryValues => ({ featureName: name, featureNameTh: nameTh });

/** One entry per name that `next` changes (undefined = not changed); each says which feature it is. */
export function serverFeatureHistoryChanges(
  current: ServerFeatureNames,
  next: Partial<ServerFeatureNames>,
): CatalogValueChange[] {
  const featureName = next.name ?? current.name;
  const changes: CatalogValueChange[] = [];
  if (featureName !== current.name) {
    changes.push({ before: { featureName: current.name }, after: { featureName } });
  }
  if (next.nameTh !== undefined && next.nameTh !== current.nameTh) {
    changes.push({
      before: { featureName, featureNameTh: current.nameTh },
      after: { featureName, featureNameTh: next.nameTh },
    });
  }
  return changes;
}

/** The entry of a `retired` or `restored` row. */
export const serverFeatureRetiredChange = (
  featureName: string,
  retired: boolean,
): CatalogValueChange => ({
  before: { featureName, retired: !retired },
  after: { featureName, retired },
});

// ---------------------------------------------------------------- the History tab

/** Rows of one save with the same feature, market, before and after: "Classes 25, 35: ...". */
export interface ServerHistoryLine {
  featureId: number;
  featureName: string;
  /** '' = all markets. */
  market: string;
  /** Null = Not recorded. */
  before: CatalogHistoryValues | null;
  after: CatalogHistoryValues | null;
  /** As they were named then, in order; never "all classes", which cannot be proved later. */
  sizes: number[];
  entries: CatalogHistoryEntryDTO[];
}

const side = (values: CatalogHistoryValues | null) =>
  values && [values.enabled, values.fromVersion?.id ?? null];

/** The `server_value` rows of ONE saved operation, joined; other rows are left out. */
export function serverHistoryLines(
  entries: readonly CatalogHistoryEntryDTO[],
): ServerHistoryLine[] {
  const lines = new Map<string, ServerHistoryLine>();
  for (const entry of entries) {
    const { entityType, entityId, before, after } = entry;
    const told = after ?? before;
    if (entityType !== 'server_value' || !told) continue;
    const market = told.market ?? '';
    // The model too: one save can change several.
    const key = JSON.stringify([entry.modelCode, entityId, market, side(before), side(after)]);
    const found = lines.get(key);
    const line = found ?? {
      featureId: entityId,
      featureName: told.featureName ?? '',
      market,
      before,
      after,
      sizes: [],
      entries: [],
    };
    if (!found) lines.set(key, line);
    line.entries.push(entry);
    if (told.size !== undefined && !line.sizes.includes(told.size)) line.sizes.push(told.size);
  }
  for (const line of lines.values()) line.sizes.sort((a, b) => a - b);
  return inReadingOrder([...lines.values()]);
}

/** Models and features as they were saved; in each the values for all markets first, by class. */
function inReadingOrder(lines: readonly ServerHistoryLine[]): ServerHistoryLine[] {
  const subject = (l: ServerHistoryLine) => `${l.entries[0]!.modelCode} ${l.featureId}`;
  const subjects = [...new Set(lines.map(subject))];
  return lines.toSorted(
    (a, b) =>
      subjects.indexOf(subject(a)) - subjects.indexOf(subject(b)) ||
      a.market.localeCompare(b.market) ||
      (a.sizes[0] ?? 0) - (b.sizes[0] ?? 0),
  );
}

/** Quick views of the History tab in their order, as the address names them. */
export const CATALOG_HISTORY_VIEWS = ['all', 'sets', 'app', 'server', 'spec', 'market'] as const;
export type CatalogHistoryView = (typeof CATALOG_HISTORY_VIEWS)[number];

type ViewRow = Pick<CatalogHistoryEntryDTO, 'entityType' | 'action' | 'after'>;

/** The view of a row besides All; null = only under All (a class added, names, retire ...). */
export function catalogHistoryViewOf({
  entityType,
  action,
  after,
}: ViewRow): Exclude<CatalogHistoryView, 'all'> | null {
  switch (entityType) {
    case 'configuration':
    case 'proposal':
      return 'sets';
    case 'app_support':
      return 'app';
    case 'server_value':
      return 'server';
    case 'spec':
      return 'spec';
    case 'model':
    case 'class':
      if (action === 'recorded' || action === 'corrected') return 'sets';
      return action === 'updated' && after?.marketStatus !== undefined ? 'market' : null;
    default:
      return null;
  }
}

/** The rows of a view; a save with rows of several views gives each only its own. */
export const catalogHistoryOfView = <E extends ViewRow>(
  entries: readonly E[],
  view: CatalogHistoryView,
): E[] => entries.filter((e) => view === 'all' || catalogHistoryViewOf(e) === view);

/**
 * Changes among rows of ONE saved operation: joined server rows count as one, and so does one change
 * of a set, which has a row for each class. Every number of the History tab is a sum of these.
 */
export function catalogChangeCount(entries: readonly CatalogHistoryEntryDTO[]): number {
  const [first] = entries;
  if (!first) return 0;
  const oneReview = entries.every(
    (e) =>
      e.entityType === 'configuration' &&
      e.entityId === first.entityId &&
      e.action === first.action,
  );
  if (oneReview) return 1;
  const others = entries.filter((e) => e.entityType !== 'server_value').length;
  return others + serverHistoryLines(entries).length;
}
