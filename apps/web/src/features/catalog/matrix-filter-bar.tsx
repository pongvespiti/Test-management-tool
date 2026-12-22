'use client';

import {
  catalogIdCounts,
  catalogMarketChoices,
  filterCatalogMatrixModels,
  matchCatalogIds,
  normalizeCatalogId,
  type CatalogMatrixModelDTO,
} from '@tmt/shared';
import { CircleDashed } from 'lucide-react';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { TextMenu } from '@/components/common/text-menu';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import type { MatrixUrlState } from './use-matrix-url-state';

/** Model search, the filters Market and SW/EEPROM, and what they found in words. */
export function MatrixFilterBar({
  models,
  state,
}: {
  models: readonly CatalogMatrixModelDTO[];
  state: MatrixUrlState;
}) {
  const t = useT();
  const maxId = useOptions().data?.limits.catalog.maxUnitId;
  const { markets, ids } = state;
  const q = state.model.text;
  const countWith = (market: string) =>
    filterCatalogMatrixModels(models, { q, markets: [market], ids }).length;
  // A market in the address stays in its menu even when no model has it (any more).
  const choices = [...new Set([...catalogMarketChoices(models), ...markets])];

  const fields: FilterField[] = [
    {
      id: 'market',
      label: 'Market',
      chip: chipText(markets),
      onRemove: () => state.setMarkets([]),
      menu: (
        <ValueMenu
          name="Market"
          options={choices.map((m) => ({ value: m, label: m, count: countWith(m) }))}
          selected={markets}
          onChange={state.setMarkets}
        />
      ),
    },
    {
      id: 'ids',
      label: 'SW/EEPROM',
      chip: normalizeCatalogId(ids) || null,
      onRemove: () => state.setIds(''),
      menu: (close) => (
        <TextMenu
          name="SW/EEPROM"
          help={t('Part of an SW or EEPROM ID, indoor or outdoor. Looks at the sets in use now.')}
          value={ids}
          maxLength={maxId}
          onApply={(next) => {
            state.setIds(next);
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
          aria-label={t('Find a model')}
          placeholder={t('Find a model…')}
          value={q}
          onValueChange={state.model.set}
          onClear={state.model.clear}
          className="max-w-[300px] min-w-0 flex-[1_1_240px]"
        />
      }
      filters={fields}
      onClearAll={state.clearFilters}
      below={<FoundLines models={models} q={q} markets={markets} ids={ids} />}
    />
  );
}

/** What the market and ID filters found, and what the ID filter cannot find. */
function FoundLines({
  models,
  q,
  markets,
  ids,
}: {
  models: readonly CatalogMatrixModelDTO[];
  q: string;
  markets: readonly string[];
  ids: string;
}) {
  const t = useT();
  const id = normalizeCatalogId(ids);
  if (markets.length === 0 && !id) return null;
  const sold = filterCatalogMatrixModels(models, { q: '', markets, ids: '' });
  const found = id ? filterCatalogMatrixModels(models, { q, markets, ids }) : [];
  const classes = found.reduce((sum, m) => sum + matchCatalogIds(m, ids).length, 0);
  const withoutIds = id
    ? filterCatalogMatrixModels(models, { q, markets, ids: '' }).reduce(
        (sum, m) => sum + catalogIdCounts(m).none,
        0,
      )
    : 0;
  return (
    <div className="flex flex-col gap-1 text-[13px] text-muted-foreground">
      {markets.length > 0 && (
        <p>
          {t('{shown} of {models} are sold in {markets}.', {
            shown: sold.length,
            models: pluralize(models.length, 'model'),
            markets: markets.join(` ${t('or|markets')} `),
          })}
        </p>
      )}
      {id && (
        <p className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span className="text-foreground">
            {classes === 1
              ? t('1 class in {models} uses {id}.', {
                  models: pluralize(found.length, 'model'),
                  id,
                })
              : t('{classes} in {models} use {id}.', {
                  classes: pluralize(classes, 'class', 'classes'),
                  models: pluralize(found.length, 'model'),
                  id,
                })}
          </span>
          {withoutIds > 0 && (
            <span className="flex items-center gap-2">
              <CircleDashed aria-hidden className="size-4 flex-none" />
              {withoutIds === 1
                ? t('1 class has no IDs recorded, so this filter cannot find it.')
                : t('{n} classes have no IDs recorded, so this filter cannot find them.', {
                    n: withoutIds,
                  })}
            </span>
          )}
        </p>
      )}
    </div>
  );
}
