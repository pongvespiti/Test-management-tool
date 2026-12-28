'use client';

import {
  catalogGenChoices,
  catalogMarketChoices,
  type CatalogMarketStatus,
  type CatalogModelDTO,
  type CatalogTraitFilter,
} from '@tmt/shared';
import type { FilterField } from '@/components/common/filter-bar';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';

/** The filters Market, Market status and Gen, the same on AC models and on the App support plan. */
export function traitFilterFields({
  models,
  statuses,
  filter,
  setFilter,
  countWith,
}: {
  models: readonly CatalogModelDTO[];
  statuses: readonly CatalogMarketStatus[];
  filter: CatalogTraitFilter;
  setFilter: (patch: Partial<CatalogTraitFilter>) => void;
  /** Models a value would show with the other filters as they are. */
  countWith: (patch: Partial<CatalogTraitFilter>) => number;
}): Record<'market' | 'status' | 'gen', FilterField> {
  // A value in the address stays in its menu even when no model has it (any more).
  const markets = [...new Set([...catalogMarketChoices(models), ...filter.markets])];
  const gens = [...new Set([...catalogGenChoices(models), ...(filter.gen ? [filter.gen] : [])])];
  return {
    market: {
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
    status: {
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
    gen: {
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
  };
}
