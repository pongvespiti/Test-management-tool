'use client';

import {
  filterCatalogFunctions,
  filterCatalogMatrixModels,
  groupCatalogFunctions,
  type CatalogFunctionMatrixDTO,
} from '@tmt/shared';
import { Grid3x3 } from 'lucide-react';
import { useMemo } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SearchInput, SegmentedControl } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { useCatalogFunctionMatrix } from '@/services/catalog-functions';
import { useOptions } from '@/services/options';
import { FunctionMatrix } from './function-matrix';
import { MatrixFilterBar } from './matrix-filter-bar';
import { CONTROL_PATH_TEXTS, SPEC_VALUE_TEXTS } from './spec-texts';
import { SpecChip } from './spec-value';
import { useMatrixUrlState } from './use-matrix-url-state';

const ICON = <Grid3x3 className="size-6" strokeWidth={1.6} />;
const ALL_GROUPS = 'all';
const GROUP = 'group:';

/** Route `/catalog/functions`: the declared spec of all models (pictures 7, 7b, 7c). */
export function FunctionSupportPage() {
  const matrix = useCatalogFunctionMatrix();
  const options = useOptions();
  return (
    <>
      <PageHeader
        title="Function support"
        help="catalog-functions"
        subtitle="One list for all projects."
      />
      {matrix.data && options.data ? (
        <MatrixCard data={matrix.data} lists={options.data.values} />
      ) : (
        <QueryState query={matrix.data ? options : matrix}>{null}</QueryState>
      )}
    </>
  );
}

function MatrixCard({
  data,
  lists,
}: {
  data: CatalogFunctionMatrixDTO;
  lists: NonNullable<ReturnType<typeof useOptions>['data']>['values'];
}) {
  const t = useT();
  const state = useMatrixUrlState();
  const paths = lists.catalogControlPaths;
  const path = paths.find((p) => p === state.path) ?? paths[0]!;
  const allGroups = useMemo(() => groupCatalogFunctions(data.functions), [data.functions]);
  // A group in the address that is not there (any more) means all of them.
  const groupName = allGroups.find((g) => g.groupName === state.group)?.groupName ?? null;
  const functions = filterCatalogFunctions(data.functions, { q: state.fn.text, groupName });
  const models = filterCatalogMatrixModels(data.models, {
    q: state.model.text,
    markets: state.markets,
    ids: state.ids,
  });

  if (data.models.length === 0 || data.functions.length === 0)
    return (
      <Card className="py-0">
        <EmptyState
          icon={ICON}
          title={data.models.length === 0 ? t('No AC models yet') : t('No functions yet')}
          description={
            data.models.length === 0
              ? t('A lead or manager adds the models.')
              : t('A lead or manager adds the functions.')
          }
        />
      </Card>
    );

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <MatrixFilterBar models={data.models} state={state} />
      <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
        <Select
          value={groupName === null ? ALL_GROUPS : `${GROUP}${groupName}`}
          onValueChange={(v) => state.setGroup(v === ALL_GROUPS ? null : v.slice(GROUP.length))}
        >
          <SelectTrigger aria-label={t('Function group')} className="min-w-[240px]">
            <span>
              {t('Function group')}: <SelectValue />
            </span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_GROUPS}>
              {t('All')} ({data.functions.length})
            </SelectItem>
            {allGroups.map((g) => (
              <SelectItem key={g.groupName} value={`${GROUP}${g.groupName}`}>
                {g.groupName} ({g.functions.length})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <SearchInput
          aria-label={t('Find a function')}
          placeholder={t('Find a function…')}
          value={state.fn.text}
          onValueChange={state.fn.set}
          onClear={state.fn.clear}
          className="max-w-[260px] min-w-0 flex-[1_1_200px]"
        />
        <SegmentedControl
          aria-label={t('Control path')}
          size="default"
          className="ml-auto"
          value={path}
          onChange={state.setPath}
          options={paths.map((p) => ({ value: p, label: CONTROL_PATH_TEXTS[p].toggle }))}
        />
      </div>
      {models.length === 0 || functions.length === 0 ? (
        <div className="border-t">
          <EmptyState
            compact
            icon={ICON}
            title={models.length === 0 ? t('No models match') : t('No functions match')}
            action={
              <Button variant="outline" onClick={state.clearFilters}>
                {t('Clear filters')}
              </Button>
            }
          />
        </div>
      ) : (
        <FunctionMatrix
          models={models}
          groups={groupCatalogFunctions(functions)}
          path={path}
          paths={paths}
          oneGroup={groupName !== null}
          ids={state.ids}
        />
      )}
      {state.ids && (
        <p className="border-t px-5 py-3 text-[13px] text-muted-foreground">
          {t('Each value is about all classes of the model, not only the classes that match.')}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t px-5 py-3 text-[13px]">
        <ul aria-label={t('Key|legend')} className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <li className="font-semibold">{t('Spec')}</li>
          {lists.catalogSpecValues.map((value) => (
            <li key={value} className="flex items-center gap-2">
              <span aria-hidden>
                <SpecChip value={value} />
              </span>
              {t(SPEC_VALUE_TEXTS[value].label)}
            </li>
          ))}
        </ul>
        <p role="status" className="text-muted-foreground">
          {t('{shown} of {models}', {
            shown: models.length,
            models: pluralize(data.models.length, 'model'),
          })}
        </p>
      </div>
    </Card>
  );
}
