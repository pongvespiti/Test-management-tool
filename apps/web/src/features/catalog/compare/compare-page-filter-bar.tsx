'use client';

import { catalogMarketChoices, normalizeCatalogId, type CatalogMatrixModelDTO } from '@tmt/shared';
import type { ReactNode } from 'react';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { TextMenu } from '@/components/common/text-menu';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import type { CompareUrlState } from './compare-page-url-state';
import {
  COMPARE_VIEWS,
  compareViewCounts,
  countUnitsBy,
  shownGroups,
  type CompareGroup,
  type CompareView,
} from './compare-units-model';

/** English texts of the quick views. */
export const COMPARE_QUICK_VIEWS: Record<CompareView, { label: string }> = {
  all: { label: 'All' },
  shared: { label: 'Shares its SW number' },
};

/** Search, quick views, and the filters Model, Market and SW/EEPROM. The counts are units. */
export function CompareFilterBar({
  models,
  groups,
  state,
  below,
}: {
  models: readonly CatalogMatrixModelDTO[];
  groups: readonly CompareGroup[];
  state: CompareUrlState;
  below: ReactNode;
}) {
  const t = useT();
  const limits = useOptions().data?.limits.catalog;
  const { filter } = state;
  const counts = compareViewCounts(groups, filter);
  const chosen = models.filter((m) => filter.models.includes(m.id));

  const fields: FilterField[] = [
    {
      id: 'model',
      label: 'Model',
      chip:
        chosen.length > 1
          ? t('{n} chosen|models', { n: chosen.length })
          : (chosen[0]?.code ?? null),
      onRemove: () => state.setModels([]),
      menu: <ModelMenu models={models} groups={groups} state={state} />,
    },
    {
      id: 'market',
      label: 'Market',
      chip: chipText(filter.markets),
      onRemove: () => state.setMarkets([]),
      menu: <MarketMenu models={models} groups={groups} state={state} />,
    },
    {
      id: 'ids',
      label: 'SW/EEPROM',
      chip: normalizeCatalogId(filter.ids) || null,
      onRemove: () => state.setIds(''),
      menu: (close) => (
        <TextMenu
          name="SW/EEPROM"
          help={t('Part of an SW or EEPROM ID, indoor or outdoor. Looks at the sets in use now.')}
          value={filter.ids}
          maxLength={limits?.maxUnitId}
          onApply={(ids) => {
            state.setIds(ids);
            close();
          }}
        />
      ),
    },
  ];

  return (
    <FilterBar
      search={
        <SearchInput
          aria-label={t('Find a class or SW')}
          placeholder={t('Find a class or SW…')}
          value={filter.q}
          maxLength={limits?.maxSearch}
          onValueChange={state.setSearch}
          onClear={state.clearSearch}
          className="max-w-[300px] min-w-0 flex-[1_1_220px]"
        />
      }
      quick={
        <QuickViews
          label="Quick views"
          active={filter.view}
          onSelect={(id) => state.setView(id as CompareView)}
          views={COMPARE_VIEWS.map((view) => ({
            id: view,
            ...COMPARE_QUICK_VIEWS[view],
            count: counts[view],
          }))}
        />
      }
      filters={fields}
      onClearAll={state.clearFilters}
      below={below}
    />
  );
}

interface MenuProps {
  models: readonly CatalogMatrixModelDTO[];
  groups: readonly CompareGroup[];
  state: CompareUrlState;
}

/** The menus count when they are open, not with every key typed in the search box. */
function ModelMenu({ models, groups, state }: MenuProps) {
  const { filter } = state;
  const counts = countUnitsBy(shownGroups(groups, { ...filter, models: [] }), (u) => [u.model.id]);
  return (
    <ValueMenu
      name="Model"
      options={models.map((m) => ({
        value: String(m.id),
        label: m.code,
        count: counts.get(m.id) ?? 0,
      }))}
      selected={filter.models.map(String)}
      onChange={(ids) => state.setModels(ids.map(Number))}
    />
  );
}

function MarketMenu({ models, groups, state }: MenuProps) {
  const { filter } = state;
  const counts = countUnitsBy(
    shownGroups(groups, { ...filter, markets: [] }),
    (u) => u.model.markets,
  );
  // A market in the address stays in the menu even when no model has it (any more).
  const markets = [...new Set([...catalogMarketChoices(models), ...filter.markets])];
  return (
    <ValueMenu
      name="Market"
      options={markets.map((m) => ({ value: m, label: m, count: counts.get(m) ?? 0 }))}
      selected={filter.markets}
      onChange={state.setMarkets}
    />
  );
}
