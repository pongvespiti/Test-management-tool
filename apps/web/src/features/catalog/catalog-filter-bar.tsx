'use client';

import {
  CATALOG_QUICK_VIEWS,
  catalogGenChoices,
  catalogMarketChoices,
  catalogQuickViewCounts,
  filterCatalogModels,
  type CatalogMarketStatus,
  type CatalogModelDTO,
  type CatalogModelFilter,
  type CatalogQuickView,
} from '@tmt/shared';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import type { CatalogUrlState } from './use-catalog-url-state';

const RETIRED = 'retired';

const VIEW_LABELS: Record<CatalogQuickView, string> = { all: 'All', ids_missing: 'IDs missing' };

/** Search, quick views, and the filters Market, Market status, Gen and Retired models. */
export function CatalogFilterBar({
  models,
  statuses,
  state,
}: {
  models: readonly CatalogModelDTO[] | undefined;
  statuses: readonly CatalogMarketStatus[];
  state: CatalogUrlState;
}) {
  const t = useT();
  const { filter, setFilter } = state;
  const all = models ?? [];
  const counts = models && catalogQuickViewCounts(models, filter);
  /** Models a value would show with the other filters as they are. */
  const countWith = (patch: Partial<CatalogModelFilter>) =>
    filterCatalogModels(all, { ...filter, ...patch }).length;

  // A value in the address stays in its menu even when no model has it (any more).
  const markets = [...new Set([...catalogMarketChoices(all), ...filter.markets])];
  const gens = [...new Set([...catalogGenChoices(all), ...(filter.gen ? [filter.gen] : [])])];

  const fields: FilterField[] = [
    {
      id: 'market',
      label: 'Market',
      chip: chipText(filter.markets),
      onRemove: () => setFilter({ markets: [] }),
      menu: (
        <ValueMenu
          name="Market"
          options={markets.map((m) => ({
            value: m,
            label: m,
            count: countWith({ markets: [m] }),
          }))}
          selected={filter.markets}
          onChange={(values) => setFilter({ markets: values })}
        />
      ),
    },
    {
      id: 'status',
      label: 'Market status',
      chip: chipText(filter.marketStatuses.map((s) => CATALOG_MARKET_STATUS_LABELS[s])),
      onRemove: () => setFilter({ marketStatuses: [] }),
      menu: (
        <ValueMenu
          name="Market status"
          options={statuses.map((s) => ({
            value: s,
            label: CATALOG_MARKET_STATUS_LABELS[s],
            count: countWith({ marketStatuses: [s] }),
          }))}
          selected={filter.marketStatuses}
          onChange={(values) =>
            setFilter({ marketStatuses: statuses.filter((s) => values.includes(s)) })
          }
        />
      ),
    },
    {
      id: 'gen',
      label: 'Gen',
      chip: filter.gen,
      onRemove: () => setFilter({ gen: null }),
      menu: (
        <ValueMenu
          name="Gen"
          single
          options={gens.map((g) => ({ value: g, label: g, count: countWith({ gen: g }) }))}
          selected={filter.gen ? [filter.gen] : []}
          onChange={([gen]) => setFilter({ gen: gen ?? null })}
        />
      ),
    },
    {
      id: RETIRED,
      label: 'Retired models',
      chip: filter.retired ? t('Yes') : null,
      onRemove: () => setFilter({ retired: false }),
      menu: (
        <ValueMenu
          name="Retired models"
          single
          options={[
            {
              value: RETIRED,
              label: t('Only retired models'),
              count: countWith({ retired: true }),
            },
          ]}
          selected={filter.retired ? [RETIRED] : []}
          onChange={([value]) => setFilter({ retired: value !== undefined })}
        />
      ),
    },
  ];

  return (
    <FilterBar
      search={
        <SearchInput
          aria-label={t('Search models')}
          placeholder={t('Search model or note…')}
          value={filter.q}
          onValueChange={state.setSearch}
          onClear={state.clearSearch}
          className="max-w-[300px] min-w-0 flex-[1_1_240px]"
        />
      }
      quick={
        <QuickViews
          label="Quick views"
          active={filter.view}
          onSelect={(id) => setFilter({ view: id as CatalogQuickView })}
          views={CATALOG_QUICK_VIEWS.map((view) => ({
            id: view,
            label: VIEW_LABELS[view],
            count: counts?.[view],
          }))}
        />
      }
      filters={fields}
      onClearAll={state.clearFilters}
    />
  );
}
