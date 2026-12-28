'use client';

import {
  CATALOG_QUICK_VIEWS,
  catalogIdCounts,
  catalogQuickViewCounts,
  filterCatalogModels,
  normalizeCatalogId,
  type CatalogAppChoice,
  type CatalogMarketStatus,
  type CatalogModelDTO,
  type CatalogModelFilter,
  type CatalogQuickView,
} from '@tmt/shared';
import { CircleDashed } from 'lucide-react';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { QuickViews } from '@/components/common/quick-views';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { TextMenu } from '@/components/common/text-menu';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { APP_CHOICE_TEXTS } from './app-support/app-support-texts';
import { traitFilterFields } from './trait-filter-fields';
import type { CatalogUrlState } from './use-catalog-url-state';

const RETIRED = 'retired';

const VIEW_LABELS: Record<CatalogQuickView, string> = { all: 'All', ids_missing: 'IDs missing' };

/** Search, quick views, and the filters Market, SW/EEPROM, Market status, App support, Gen, Retired models. */
export function CatalogFilterBar({
  models,
  statuses,
  appChoices,
  state,
}: {
  models: readonly CatalogModelDTO[] | undefined;
  statuses: readonly CatalogMarketStatus[];
  appChoices: readonly CatalogAppChoice[];
  state: CatalogUrlState;
}) {
  const t = useT();
  const { filter, setFilter } = state;
  const maxId = useOptions().data?.limits.catalog.maxUnitId;
  const all = models ?? [];
  const counts = models && catalogQuickViewCounts(models, filter);
  /** Models a value would show with the other filters as they are. */
  const countWith = (patch: Partial<CatalogModelFilter>) =>
    filterCatalogModels(all, { ...filter, ...patch }).length;

  /** Classes without IDs in the models the other filters leave: this filter cannot find them. */
  const withoutIds = filter.ids
    ? filterCatalogModels(all, { ...filter, ids: '' }).reduce(
        (sum, model) => sum + catalogIdCounts(model).none,
        0,
      )
    : 0;

  const appText = (choice: CatalogAppChoice) => t(APP_CHOICE_TEXTS[choice].label);

  const traits = traitFilterFields({ models: all, statuses, filter, setFilter, countWith });
  const fields: FilterField[] = [
    traits.market,
    {
      id: 'ids',
      label: 'SW/EEPROM',
      chip: normalizeCatalogId(filter.ids) || null,
      onRemove: () => setFilter({ ids: '' }),
      menu: (close) => (
        <TextMenu
          name="SW/EEPROM"
          help={t('Part of an SW or EEPROM ID, indoor or outdoor. Looks at the sets in use now.')}
          value={filter.ids}
          maxLength={maxId}
          onApply={(ids) => {
            setFilter({ ids });
            close();
          }}
        />
      ),
    },
    traits.status,
    {
      id: 'app',
      label: 'App support',
      chip: chipText(filter.appSupports.map(appText)),
      onRemove: () => setFilter({ appSupports: [] }),
      menu: (
        <ValueMenu
          name="App support"
          options={appChoices.map((choice) => ({
            value: choice,
            label: appText(choice),
            count: countWith({ appSupports: [choice] }),
          }))}
          selected={filter.appSupports}
          onChange={(values) =>
            setFilter({ appSupports: appChoices.filter((c) => values.includes(c)) })
          }
        />
      ),
    },
    traits.gen,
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
      below={
        withoutIds > 0 && (
          <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
            <CircleDashed aria-hidden className="size-4 flex-none" />
            {withoutIds === 1
              ? t('1 class has no IDs recorded, so this filter cannot find it.')
              : t('{n} classes have no IDs recorded, so this filter cannot find them.', {
                  n: withoutIds,
                })}
          </p>
        )
      }
    />
  );
}
