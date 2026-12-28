'use client';

import {
  catalogIdCounts,
  catalogMarketChoices,
  filterCatalogByValues,
  filterCatalogMatrixModels,
  matchCatalogIds,
  normalizeCatalogId,
  type CatalogFunctionGroup,
  type CatalogFunctionRefDTO,
  type CatalogMatrixModelDTO,
  type CatalogSpecValue,
  type CatalogValueFilter,
  type CatalogValueSort,
} from '@tmt/shared';
import { CircleDashed } from 'lucide-react';
import type { ReactNode } from 'react';
import { FilterBar, type FilterField } from '@/components/common/filter-bar';
import { SearchInput } from '@/components/common/list-controls';
import { TextMenu } from '@/components/common/text-menu';
import { chipText, ValueMenu } from '@/components/common/value-menu';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { functionCounts } from './matrix-rows';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS, VALUE_SORT_TEXTS } from './spec-texts';
import type { MatrixUrlState } from './use-matrix-url-state';

/**
 * The toolbar of Function support in one line: model search, function search, "+ Filter" (function
 * group, market, SW/EEPROM) and `actions`. The chips in the line below also name the values chosen
 * in the headings and the order, whether or not their column is shown.
 */
export function MatrixFilterBar({
  models,
  groups,
  group,
  filters,
  sort,
  specValues,
  state,
  versionField,
  serverShown,
  actions,
}: {
  models: readonly CatalogMatrixModelDTO[];
  /** All functions. */
  groups: readonly CatalogFunctionGroup<CatalogFunctionRefDTO>[];
  /** The chosen group, when there is one of that name. */
  group: string | null;
  /** Value filters and order of functions that exist. */
  filters: readonly CatalogValueFilter[];
  sort: CatalogValueSort | null;
  specValues: readonly CatalogSpecValue[];
  state: MatrixUrlState;
  /** The filter App version of the server columns; null without a server feature. */
  versionField: FilterField | null;
  /** At least one server column is there. */
  serverShown: boolean;
  actions: ReactNode;
}) {
  const t = useT();
  const limits = useOptions().data?.limits.catalog;
  const { markets, ids } = state;
  const q = state.model.text;
  // Counts and sentences are about the table, so they follow the value filters too.
  const valued = filterCatalogByValues(models, filters);
  const countWith = (market: string) =>
    filterCatalogMatrixModels(valued, { q, markets: [market], ids }).length;
  // A market in the address stays in its menu even when no model has it (any more).
  const choices = [...new Set([...catalogMarketChoices(models), ...markets])];
  const functions = groups.flatMap((g) => g.functions);
  /** "Eco via app". */
  const cellName = ({
    functionId,
    controlPath,
  }: Pick<CatalogValueFilter, 'functionId' | 'controlPath'>) =>
    t(CONTROL_PATH_TEXTS[controlPath].cell, {
      name: functions.find((f) => f.id === functionId)?.name,
    });

  const valueField = (filter: CatalogValueFilter): FilterField => {
    const rows = filterCatalogMatrixModels(models, { q, markets, ids });
    const { functionId, controlPath, values } = filter;
    const { counts } = functionCounts(rows, filters, [functionId], controlPath).get(functionId)!;
    return {
      id: `values:${functionId}:${controlPath}`,
      label: cellName(filter),
      chip: values.map((v) => t(SPEC_VALUE_TEXTS[v].label)).join(', '),
      chipOnly: true,
      onRemove: () => state.setValues({ ...filter, values: [] }),
      menu: (
        <ValueMenu
          name={cellName(filter)}
          options={specValues.map((v) => ({
            value: v,
            label: t(SPEC_VALUE_TEXTS[v].label),
            count: counts[v],
          }))}
          selected={values}
          onChange={(next) =>
            state.setValues({ ...filter, values: specValues.filter((v) => next.includes(v)) })
          }
        />
      ),
    };
  };
  const sortField = (by: CatalogValueSort): FilterField => ({
    id: 'sort',
    label: t('Sorted by {name}', { name: cellName(by) }),
    chip: t(VALUE_SORT_TEXTS[by.dir]),
    chipOnly: true,
    onRemove: () => state.setSort(null),
    menu: (
      <ValueMenu
        name="Order"
        single
        options={(['asc', 'desc'] as const).map((dir) => ({
          value: dir,
          label: t(VALUE_SORT_TEXTS[dir]),
        }))}
        selected={[by.dir]}
        onChange={([dir]) => state.setSort(dir ? { ...by, dir: dir as 'asc' | 'desc' } : null)}
      />
    ),
  });

  const fields: FilterField[] = [
    {
      id: 'group',
      label: 'Function group',
      chip: group,
      onRemove: () => state.setGroup(null),
      menu: (close) => (
        <ValueMenu
          name="Function group"
          single
          options={groups.map((g) => ({
            value: g.groupName,
            label: g.groupName,
            count: g.functions.length,
          }))}
          selected={group === null ? [] : [group]}
          onChange={([next]) => {
            state.setGroup(next ?? null);
            close();
          }}
        />
      ),
    },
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
          maxLength={limits?.maxUnitId}
          onApply={(next) => {
            state.setIds(next);
            close();
          }}
        />
      ),
    },
    ...(versionField ? [versionField] : []),
    ...filters.map(valueField),
    ...(sort ? [sortField(sort)] : []),
  ];

  return (
    <FilterBar
      chipsBelow
      search={
        <SearchInput
          aria-label={t('Find a model')}
          placeholder={t('Find a model…')}
          value={q}
          maxLength={limits?.maxSearch}
          onValueChange={state.model.set}
          onClear={state.model.clear}
          className="max-w-[260px] min-w-0 flex-[1_1_150px]"
        />
      }
      quick={
        <SearchInput
          aria-label={t('Find a function')}
          placeholder={t('Find a function…')}
          value={state.fn.text}
          maxLength={limits?.maxSearch}
          onValueChange={state.fn.set}
          onClear={state.fn.clear}
          className="max-w-[260px] min-w-0 flex-[1_1_150px]"
        />
      }
      filters={fields}
      onClearAll={state.clearFilters}
      view={actions}
      below={
        <FoundLines
          all={models}
          models={valued}
          q={q}
          markets={markets}
          ids={ids}
          serverShown={serverShown}
        />
      }
    />
  );
}

/** What the market and ID filters found, and what the ID filter cannot find. */
function FoundLines({
  all,
  models,
  q,
  markets,
  ids,
  serverShown,
}: {
  all: readonly CatalogMatrixModelDTO[];
  /** Those that fit the value filters. */
  models: readonly CatalogMatrixModelDTO[];
  q: string;
  markets: readonly string[];
  ids: string;
  serverShown: boolean;
}) {
  const t = useT();
  const id = normalizeCatalogId(ids);
  if (markets.length === 0 && !id) return null;
  const sold = filterCatalogMatrixModels(all, { q: '', markets, ids: '' });
  const found = id ? filterCatalogMatrixModels(models, { q, markets, ids }) : [];
  const classes = found.reduce((sum, m) => sum + matchCatalogIds(m, ids).length, 0);
  const withoutIds = id
    ? filterCatalogMatrixModels(models, { q, markets, ids: '' }).reduce(
        (sum, m) => sum + catalogIdCounts(m).none,
        0,
      )
    : 0;
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-0.5 text-[13px] text-muted-foreground">
      {markets.length > 0 && (
        <p>
          {t('{shown} of {models} are sold in {markets}.', {
            shown: sold.length,
            models: pluralize(all.length, 'model'),
            markets: markets.join(` ${t('or|markets')} `),
          })}
        </p>
      )}
      {markets.length > 0 && serverShown && (
        <p>
          {t('The server columns show the values for {markets}.', {
            markets: markets.join(` ${t('and|markets')} `),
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
