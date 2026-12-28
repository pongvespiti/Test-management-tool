'use client';

import {
  APP_BOARD_VIEWS,
  appBoardViewCounts,
  filterAppBoardModels,
  type AppBoardView,
  type CatalogMarketStatus,
  type CatalogModelDTO,
} from '@tmt/shared';
import { useMemo } from 'react';
import { FilterBar } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { useT } from '@/lib/i18n';
import { traitFilterFields } from '../../trait-filter-fields';
import { APP_BOARD_VIEW_TEXTS } from './app-board-texts';
import type { AppBoardUrlState } from './use-app-board-url-state';

/** Search, the quick views by place in the plan, and the filters Market, Market status and Gen. */
export function AppBoardFilterBar({
  models,
  statuses,
  state,
}: {
  /** The models in use. */
  models: readonly CatalogModelDTO[];
  statuses: readonly CatalogMarketStatus[];
  state: AppBoardUrlState;
}) {
  const t = useT();
  const { filter, setFilter } = state;
  const counts = useMemo(() => appBoardViewCounts(models, filter), [models, filter]);
  const { market, status, gen } = traitFilterFields({
    models,
    statuses,
    filter,
    setFilter,
    countWith: (patch) => filterAppBoardModels(models, { ...filter, ...patch }).length,
  });
  return (
    <FilterBar
      search={
        <SearchInput
          aria-label={t('Search models')}
          placeholder={t('Search model…')}
          value={filter.q}
          onValueChange={state.setSearch}
          onClear={state.clearSearch}
          className="max-w-[200px] min-w-0 flex-[1_1_160px]"
        />
      }
      quick={
        <QuickViews
          label="Quick views"
          active={filter.view}
          onSelect={(id) => state.setView(id as AppBoardView)}
          views={APP_BOARD_VIEWS.map((view) => ({
            id: view,
            ...APP_BOARD_VIEW_TEXTS[view],
            count: counts[view],
          }))}
        />
      }
      filters={[market, status, gen]}
      onClearAll={state.clearFilters}
    />
  );
}
