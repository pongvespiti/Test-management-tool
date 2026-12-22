import { CATALOG_MARKET_STATUSES, type CatalogMarketStatus } from '../../enums';
import type { CatalogModelDTO } from '../../dto';
import { catalogCodeKey } from './codes';

/** Quick views of the AC model list: everything, or the models of one market status. */
export type CatalogQuickView = 'all' | CatalogMarketStatus;

export interface CatalogModelFilter {
  /** Matches the model code (with or without `-` and `/`) and the remark. */
  q: string;
  view: CatalogQuickView;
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
  markets: [],
  gen: null,
  retired: false,
};

export type CatalogFilterRow = Pick<
  CatalogModelDTO,
  'code' | 'remark' | 'markets' | 'gen' | 'marketStatus' | 'retiredAt'
>;

function matchesText(model: CatalogFilterRow, q: string): boolean {
  const text = q.trim().toLowerCase();
  if (text === '') return true;
  if (model.code.toLowerCase().includes(text)) return true;
  if (model.remark?.toLowerCase().includes(text)) return true;
  const key = catalogCodeKey(text);
  // A search for only "-" has an empty key, which every code would contain.
  return key !== '' && catalogCodeKey(model.code).includes(key);
}

/** Every filter except the quick view. */
function matchesFilters(model: CatalogFilterRow, filter: CatalogModelFilter): boolean {
  return (
    (model.retiredAt !== null) === filter.retired &&
    (filter.gen === null || model.gen === filter.gen) &&
    (filter.markets.length === 0 || filter.markets.some((m) => model.markets.includes(m))) &&
    matchesText(model, filter.q)
  );
}

export function filterCatalogModels<M extends CatalogFilterRow>(
  models: readonly M[],
  filter: CatalogModelFilter,
): M[] {
  return models.filter(
    (m) => (filter.view === 'all' || m.marketStatus === filter.view) && matchesFilters(m, filter),
  );
}

/** Number of models each quick view would show with the other filters as they are. */
export function catalogQuickViewCounts(
  models: readonly CatalogFilterRow[],
  filter: CatalogModelFilter,
): Record<CatalogQuickView, number> {
  const rows = models.filter((m) => matchesFilters(m, filter));
  const counts = { all: rows.length } as Record<CatalogQuickView, number>;
  for (const status of CATALOG_MARKET_STATUSES) {
    counts[status] = rows.filter((m) => m.marketStatus === status).length;
  }
  return counts;
}
