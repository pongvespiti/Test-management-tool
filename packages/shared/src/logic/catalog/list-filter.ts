import type { CatalogMarketStatus } from '../../enums';
import type { CatalogModelDTO } from '../../dto';
import type { CatalogServerPlace } from './server-counts';
import { appSupportChoice, appSupportCounts, type CatalogAppChoice } from './app-support';
import { catalogCodeKey, CATALOG_SIZE_MARK } from './codes';
import {
  catalogIdCounts,
  classesInUse,
  matchCatalogIds,
  modelMissesIds,
  normalizeCatalogId,
  type CatalogClassIds,
  type CatalogModelIds,
} from './ids';

/**
 * Quick views of the AC model list: everything, the models with a request that waits for approval,
 * or those that miss an SW or EEPROM ID.
 */
export const CATALOG_QUICK_VIEWS = ['all', 'waiting', 'ids_missing'] as const;
export type CatalogQuickView = (typeof CATALOG_QUICK_VIEWS)[number];

export interface CatalogServerFilter {
  featureId: number;
  places: readonly CatalogServerPlace[];
}

export interface CatalogModelFilter {
  /** Matches the model code, the codes of its classes in use and the remark. */
  q: string;
  view: CatalogQuickView;
  /** Market status of the model; empty = every status. */
  marketStatuses: readonly CatalogMarketStatus[];
  /** Place in the app support plan (`appSupportChoice`); empty = every one. */
  appSupports: readonly CatalogAppChoice[];
  /** One server feature and its places (`serverPlace`); null or no place = no filter. */
  server: CatalogServerFilter | null;
  /** Part of an SW or EEPROM ID of a current set (`matchCatalogIds`); empty = no filter. */
  ids: string;
  /** A model fits when it is sold in one of these; empty = every market. */
  markets: readonly string[];
  /** Null = every gen. */
  gen: string | null;
  /** False = only models in use; true = only retired models. */
  retired: boolean;
}

export const DEFAULT_CATALOG_MODEL_FILTER: CatalogModelFilter = {
  q: '',
  view: 'all',
  marketStatuses: [],
  appSupports: [],
  server: null,
  ids: '',
  markets: [],
  gen: null,
  retired: false,
};

export type CatalogFilterRow = Pick<
  CatalogModelDTO,
  'code' | 'remark' | 'markets' | 'gen' | 'marketStatus' | 'retiredAt' | 'appSupport' | 'waiting'
> &
  CatalogModelIds<CatalogClassIds & { code: string }>;

/** The filters that AC models and the App support plan share. */
export type CatalogTraitFilter = Pick<CatalogModelFilter, 'markets' | 'marketStatuses' | 'gen'>;

export function matchesCatalogTraits(
  model: Pick<CatalogModelDTO, 'markets' | 'marketStatus' | 'gen'>,
  filter: CatalogTraitFilter,
): boolean {
  return (
    (filter.gen === null || model.gen === filter.gen) &&
    (filter.markets.length === 0 || filter.markets.some((m) => model.markets.includes(m))) &&
    (filter.marketStatuses.length === 0 || filter.marketStatuses.includes(model.marketStatus))
  );
}

/** A search of model codes, with or without `-` and `/`; an empty text matches every code. */
export function matchesCatalogCode(code: string, q: string): boolean {
  const text = q.trim().toLowerCase();
  if (text === '' || code.toLowerCase().includes(text)) return true;
  const key = catalogCodeKey(text);
  // A search for only "-" has an empty key, which every code would contain.
  return key !== '' && catalogCodeKey(code).includes(key);
}

/**
 * The model code (`acu**x`, or `acux` without the size mark) or the code of a class in use, which is
 * what the label of a unit says (`ACU25X`).
 */
export function matchesCatalogModelCode(
  model: Pick<CatalogModelDTO, 'code'> & CatalogModelIds<CatalogClassIds & { code: string }>,
  q: string,
): boolean {
  return (
    matchesCatalogCode(model.code, q) ||
    matchesCatalogCode(model.code.replace(CATALOG_SIZE_MARK, ''), q) ||
    classesInUse(model).some((cls) => matchesCatalogCode(cls.code, q))
  );
}

function matchesText(model: CatalogFilterRow, q: string): boolean {
  if (matchesCatalogModelCode(model, q)) return true;
  return model.remark?.toLowerCase().includes(q.trim().toLowerCase()) ?? false;
}

/**
 * Where a feature stands for a model, from `serverPlace`; the values are not part of the model. Null
 * fits no place.
 */
export type CatalogServerPlaceOf<M> = (model: M, featureId: number) => CatalogServerPlace | null;

function matchesServer<M>(
  model: M,
  filter: CatalogServerFilter | null,
  placeOf: CatalogServerPlaceOf<M> | undefined,
): boolean {
  if (!filter || filter.places.length === 0) return true;
  const place = placeOf?.(model, filter.featureId) ?? null;
  return place !== null && filter.places.includes(place);
}

type InView = Pick<CatalogFilterRow, 'waiting' | 'retiredAt'> & CatalogModelIds;

const VIEWS: Record<CatalogQuickView, (model: InView) => boolean> = {
  all: () => true,
  waiting: (model) => model.waiting > 0,
  ids_missing: modelMissesIds,
};

/**
 * The models a list is made of before any filter: those in use, or the retired ones. A request can
 * also wait for a retired model, and the view `waiting` shows that one too.
 */
export const isCatalogModelListed = (
  { retiredAt, waiting }: Pick<CatalogFilterRow, 'waiting' | 'retiredAt'>,
  { view, retired }: Pick<CatalogModelFilter, 'view' | 'retired'>,
): boolean => (retiredAt !== null) === retired || (!retired && view === 'waiting' && waiting > 0);

/** Every filter except the quick view. */
function matchesFilters<M extends CatalogFilterRow>(
  model: M,
  filter: CatalogModelFilter,
  placeOf: CatalogServerPlaceOf<M> | undefined,
): boolean {
  return (
    isCatalogModelListed(model, filter) &&
    matchesCatalogTraits(model, filter) &&
    (filter.appSupports.length === 0 ||
      filter.appSupports.includes(appSupportChoice(model.appSupport))) &&
    (normalizeCatalogId(filter.ids) === '' || matchCatalogIds(model, filter.ids).length > 0) &&
    matchesServer(model, filter.server, placeOf) &&
    matchesText(model, filter.q)
  );
}

/** `placeOf` is needed for the filter `server`. */
export function filterCatalogModels<M extends CatalogFilterRow>(
  models: readonly M[],
  filter: CatalogModelFilter,
  placeOf?: CatalogServerPlaceOf<M>,
): M[] {
  return models.filter((m) => VIEWS[filter.view](m) && matchesFilters(m, filter, placeOf));
}

/** Number of models each quick view would show with the other filters as they are. */
export function catalogQuickViewCounts<M extends CatalogFilterRow>(
  models: readonly M[],
  filter: CatalogModelFilter,
  placeOf?: CatalogServerPlaceOf<M>,
): Record<CatalogQuickView, number> {
  const count = (view: CatalogQuickView) =>
    filterCatalogModels(models, { ...filter, view }, placeOf).length;
  return { all: count('all'), waiting: count('waiting'), ids_missing: count('ids_missing') };
}

export interface CatalogModelTotals {
  /** Models by their place in the app support plan. */
  appSupport: Record<CatalogAppChoice, number>;
  /** Classes: all, with all four IDs, with some, with none. */
  ids: { total: number; complete: number; partial: number; none: number };
  /** Requests that wait, for retired models too: the number of the menu. */
  waiting: number;
}

/** The summary strip of AC models: models and classes in use, whatever the filters are. */
export function catalogModelTotals(models: readonly CatalogFilterRow[]): CatalogModelTotals {
  const inUse = models.filter((m) => m.retiredAt === null);
  const ids = { total: 0, complete: 0, partial: 0, none: 0 };
  for (const model of inUse) {
    const { total, complete, none } = catalogIdCounts(model);
    ids.total += total;
    ids.complete += complete;
    ids.none += none;
    ids.partial += total - complete - none;
  }
  const waiting = models.reduce((sum, model) => sum + model.waiting, 0);
  return { appSupport: appSupportCounts(inUse), ids, waiting };
}
