/** The App support plan: which columns it has, which models stand in them, and its counts. */
import type { AppVersionRefDTO } from '../../dto-catalog-app';
import { appSupportChoice, appSupportCounts, type CatalogAppChoice } from './app-support';
import { appVersionSortKey, compareAppVersions } from './app-versions';
import { compareCatalogCodes } from './codes';
import {
  matchesCatalogModelCode,
  matchesCatalogTraits,
  type CatalogFilterRow,
  type CatalogTraitFilter,
} from './list-filter';

/** Quick views in their order; `planned` also has the models whose version is out. */
export const APP_BOARD_VIEWS = ['all', 'supported', 'planned', 'not_planned', 'not_set'] as const;
export type AppBoardView = (typeof APP_BOARD_VIEWS)[number];

export interface AppBoardFilter extends CatalogTraitFilter {
  /** Matches the model code and the codes of its classes in use. */
  q: string;
  view: AppBoardView;
}

export const DEFAULT_APP_BOARD_FILTER: AppBoardFilter = {
  q: '',
  view: 'all',
  markets: [],
  marketStatuses: [],
  gen: null,
};

/** What the board needs of a model (`CatalogModelDTO`). */
export type AppBoardModel = CatalogFilterRow;

interface ColumnCards<M> {
  /** Stays the same when a version is renamed. */
  key: string;
  /** Every model of the column that the search and filters leave, in order; its count. */
  models: M[];
  /** The cards to draw: `models`, or the first of them in Supported. */
  shown: M[];
}

export type AppBoardColumn<M extends AppBoardModel, V extends AppVersionRefDTO> = ColumnCards<M> &
  (
    | {
        kind: 'supported';
        /** Lowest and highest version of `models` (the same one twice for one); null = empty. */
        since: { from: string; to: string } | null;
      }
    | {
        kind: 'version';
        /** From the list of versions; the copy of a model only when the list has it not (yet). */
        version: V | AppVersionRefDTO;
        /**
         * A released version: "`done` of `total` are confirmed", over all models in use whatever
         * the filters. Null = not released.
         */
        confirmed: { done: number; total: number } | null;
      }
    | { kind: 'not_planned' | 'not_set' }
  );

const inUse = <M extends AppBoardModel>(models: readonly M[]): M[] =>
  models.filter((m) => m.retiredAt === null);

const matchesFilters = (model: AppBoardModel, filter: AppBoardFilter): boolean =>
  matchesCatalogTraits(model, filter) && matchesCatalogModelCode(model, filter.q);

/** The models in use that the search, the filters and the quick view leave. */
export function filterAppBoardModels<M extends AppBoardModel>(
  models: readonly M[],
  filter: AppBoardFilter,
): M[] {
  return inUse(models).filter(
    (m) =>
      (filter.view === 'all' || filter.view === appSupportChoice(m.appSupport)) &&
      matchesFilters(m, filter),
  );
}

/** Number of models of each quick view with the search and filters as they are. */
export function appBoardViewCounts(
  models: readonly AppBoardModel[],
  filter: AppBoardFilter,
): Record<AppBoardView, number> {
  const rows = filterAppBoardModels(models, { ...filter, view: 'all' });
  return { all: rows.length, ...appSupportCounts(rows) };
}

/** Models by the id of their version. */
function byVersion<M extends AppBoardModel>(models: readonly M[]): Map<number, M[]> {
  const groups = new Map<number, M[]>();
  for (const model of models) {
    const id = model.appSupport?.version?.id;
    if (id === undefined) continue;
    const group = groups.get(id);
    if (group) group.push(model);
    else groups.set(id, [model]);
  }
  return groups;
}

/**
 * The columns of the quick view, left to right: Supported, a version each in version order, Not
 * planned, Not set. Which versions have a column is decided from all models in use: those that are
 * open (not released, not retired), also empty, and the others while a model is planned for them.
 * Every model in use stands in exactly one column. `supportedShown`: cards of Supported before
 * "Show all" (`limits.catalog.boardCardsShown`); null = all.
 */
export function appBoard<M extends AppBoardModel, V extends AppVersionRefDTO>(
  models: readonly M[],
  versions: readonly V[],
  filter: AppBoardFilter,
  supportedShown: number | null,
): AppBoardColumn<M, V>[] {
  const all = inUse(models);
  const place = (rows: readonly M[], choice: CatalogAppChoice) =>
    rows.filter((m) => appSupportChoice(m.appSupport) === choice);
  const visible = all.filter((m) => matchesFilters(m, filter)).toSorted(compareCatalogCodes);

  // Models and versions are read apart, so a model may name a version the list has not (yet).
  const known = new Map<number, V | AppVersionRefDTO>();
  for (const { appSupport } of all)
    if (appSupport?.version) known.set(appSupport.version.id, appSupport.version);
  for (const v of versions) known.set(v.id, v);

  const supportedColumn = (): AppBoardColumn<M, V> => {
    const rows = place(visible, 'supported').map((model) => {
      const { name } = known.get(model.appSupport!.version!.id)!;
      return { model, name, key: appVersionSortKey(name) };
    });
    // Newest version first; equal ones stay in the order of their codes.
    rows.sort((a, b) => (a.key === b.key ? 0 : a.key < b.key ? 1 : -1));
    const sorted = rows.map((r) => r.model);
    return {
      key: 'supported',
      kind: 'supported',
      models: sorted,
      shown: supportedShown === null ? sorted : sorted.slice(0, supportedShown),
      since: rows.length > 0 ? { from: rows.at(-1)!.name, to: rows[0]!.name } : null,
    };
  };

  const versionColumns = (): AppBoardColumn<M, V>[] => {
    const planned = byVersion(place(all, 'planned'));
    const supported = byVersion(place(all, 'supported'));
    const cards = byVersion(place(visible, 'planned'));
    return [...known.values()]
      .filter((v) => planned.has(v.id) || (v.releasedOn === null && !v.retired))
      .toSorted(compareAppVersions)
      .map((version) => {
        const rows = cards.get(version.id) ?? [];
        const done = supported.get(version.id)?.length ?? 0;
        const waiting = planned.get(version.id)?.length ?? 0;
        return {
          key: `version:${version.id}`,
          kind: 'version',
          version,
          models: rows,
          shown: rows,
          confirmed: version.releasedOn === null ? null : { done, total: done + waiting },
        };
      });
  };

  const plainColumn = (kind: 'not_planned' | 'not_set'): AppBoardColumn<M, V> => {
    const rows = place(visible, kind);
    return { key: kind, kind, models: rows, shown: rows };
  };

  const has = (view: AppBoardView) => filter.view === 'all' || filter.view === view;
  return [
    ...(has('supported') ? [supportedColumn()] : []),
    ...(has('planned') ? versionColumns() : []),
    ...(has('not_planned') ? [plainColumn('not_planned')] : []),
    ...(has('not_set') ? [plainColumn('not_set')] : []),
  ];
}
