import {
  CATALOG_QUICK_VIEWS,
  DEFAULT_CATALOG_MODEL_FILTER,
  type CatalogAppChoice,
  type CatalogMarketStatus,
  type CatalogModelDTO,
  type CatalogModelFilter,
} from '@tmt/shared';
import type { ColumnSort } from '@/components/common/sortable-head';

/** The list filters as they stand in the address (`null` = not there). */
export const CATALOG_SORT_COLUMNS = ['code', 'status', 'gen', 'ref'] as const;
export type CatalogSortColumn = (typeof CATALOG_SORT_COLUMNS)[number];
export type CatalogSort = ColumnSort<CatalogSortColumn>;

const YES = 'true';

const valuesOf = (params: URLSearchParams, key: string) => [
  ...new Set((params.get(key) ?? '').split(',').filter(Boolean)),
];

/**
 * Address → filter. A view, status or app support that is not known is ignored; markets are taken as
 * written. A page without the filter App support passes no choices for it.
 */
export function catalogFilterOf(
  params: URLSearchParams,
  statuses: readonly CatalogMarketStatus[],
  appChoices: readonly CatalogAppChoice[] = [],
): CatalogModelFilter {
  return {
    ...DEFAULT_CATALOG_MODEL_FILTER,
    q: params.get('q') ?? '',
    view: CATALOG_QUICK_VIEWS.find((v) => v === params.get('view')) ?? 'all',
    marketStatuses: statuses.filter((s) => valuesOf(params, 'status').includes(s)),
    appSupports: appChoices.filter((c) => valuesOf(params, 'app').includes(c)),
    ids: params.get('ids')?.trim() ?? '',
    markets: valuesOf(params, 'market'),
    gen: params.get('gen') || null,
    retired: params.get('retired') === YES,
  };
}

/** The changed filters as address parameters (`null` removes one). */
export function catalogFilterParams(
  patch: Partial<Omit<CatalogModelFilter, 'q'>>,
): Record<string, string | null> {
  const params: Record<string, string | null> = {};
  if (patch.view !== undefined) params.view = patch.view === 'all' ? null : patch.view;
  if (patch.marketStatuses) params.status = patch.marketStatuses.join(',') || null;
  if (patch.appSupports) params.app = patch.appSupports.join(',') || null;
  if (patch.ids !== undefined) params.ids = patch.ids.trim() || null;
  if (patch.markets) params.market = patch.markets.length > 0 ? patch.markets.join(',') : null;
  if (patch.gen !== undefined) params.gen = patch.gen;
  if (patch.retired !== undefined) params.retired = patch.retired ? YES : null;
  return params;
}

export const isFilteringCatalog = (f: CatalogModelFilter): boolean =>
  f.q.trim() !== '' ||
  f.view !== 'all' ||
  f.marketStatuses.length > 0 ||
  f.appSupports.length > 0 ||
  f.ids !== '' ||
  f.markets.length > 0 ||
  f.gen !== null ||
  f.retired;

export function catalogSortOf(params: URLSearchParams): CatalogSort | null {
  const by = CATALOG_SORT_COLUMNS.find((c) => c === params.get('sort'));
  return by ? { by, dir: params.get('dir') === 'desc' ? 'desc' : 'asc' } : null;
}

const byText = (a: string, b: string) => a.localeCompare(b, 'en', { numeric: true });

/** Sorted copy; without a choice by code. Equal rows stay in the order of their codes. */
export function sortCatalogModels(
  models: readonly CatalogModelDTO[],
  sort: CatalogSort | null,
  statuses: readonly CatalogMarketStatus[],
): CatalogModelDTO[] {
  const compare: Record<CatalogSortColumn, (a: CatalogModelDTO, b: CatalogModelDTO) => number> = {
    code: () => 0,
    status: (a, b) => statuses.indexOf(a.marketStatus) - statuses.indexOf(b.marketStatus),
    gen: (a, b) => byText(a.gen, b.gen),
    ref: (a, b) => byText(a.refNo, b.refNo),
  };
  const column = compare[sort?.by ?? 'code'];
  const sign = sort?.dir === 'desc' ? -1 : 1;
  return [...models].sort((a, b) => {
    const main = column(a, b);
    if (main !== 0) return sign * main;
    return (sort?.by === 'code' ? sign : 1) * byText(a.code, b.code);
  });
}
