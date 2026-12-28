'use client';

import {
  filterCatalogByValues,
  filterCatalogFunctions,
  filterCatalogMatrixModels,
  groupCatalogFunctions,
  ofKnownCatalogFunctions,
  sortCatalogByValue,
  type CatalogFunctionMatrixDTO,
} from '@tmt/shared';
import { Grid3x3 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SegmentedControl } from '@/components/common/list-controls';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useElementWidth } from '@/hooks/use-element-width';
import { useT } from '@/lib/i18n';
import { useCatalogFunctionMatrix } from '@/services/catalog-functions';
import { useOptions } from '@/services/options';
import { AppPlanModelsSheet } from './app-support/app-plan-models-sheet';
import { takeSnapshot } from './bulk-spec-model';
import { BulkSpecSheet } from './bulk-spec-sheet';
import { FunctionMatrix } from './function-matrix';
import { functionColumnId, matrixLayout } from './matrix-columns';
import { MatrixExportButton } from './matrix-export-button';
import { MatrixFilterBar } from './matrix-filter-bar';
import { MatrixKey } from './matrix-key';
import { MatrixSelectionBar } from './matrix-selection-bar';
import { functionCounts } from './matrix-rows';
import { MatrixViewMenu } from './matrix-view-menu';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { useCanEditCatalog } from './use-catalog-rights';
import { useMatrixUrlState } from './use-matrix-url-state';
import { useMatrixView } from './use-matrix-view';
import { useModelSelection } from './use-model-selection';

type Lists = NonNullable<ReturnType<typeof useOptions>['data']>['values'];

const ICON = <Grid3x3 className="size-6" strokeWidth={1.6} />;

/**
 * Route `/catalog/functions`: the declared spec of all models. The page keeps to the height of the
 * window from `lg` up (the space of the shell is taken back with the negative margins), so that
 * only the table scrolls.
 */
export function FunctionSupportPage() {
  const matrix = useCatalogFunctionMatrix();
  const options = useOptions();
  const t = useT();
  return (
    <div className="lg:-mt-4 lg:-mb-9">
      <PageHeader
        title="Function support"
        help="catalog-functions"
        meta={t('One list for all projects.')}
      />
      {matrix.data && options.data ? (
        <MatrixData data={matrix.data} lists={options.data.values} />
      ) : (
        <QueryState query={matrix.data ? options : matrix}>{null}</QueryState>
      )}
    </div>
  );
}

function MatrixData({ data, lists }: { data: CatalogFunctionMatrixDTO; lists: Lists }) {
  const t = useT();
  if (data.models.length > 0 && data.functions.length > 0)
    return <MatrixCard data={data} lists={lists} />;
  const [title, description] =
    data.models.length === 0
      ? [t('No AC models yet'), t('A lead or manager adds the models.')]
      : [t('No functions yet'), t('A lead or manager adds the functions.')];
  return (
    <Card className="py-0">
      <EmptyState icon={ICON} title={title} description={description} />
    </Card>
  );
}

function MatrixCard({ data, lists }: { data: CatalogFunctionMatrixDTO; lists: Lists }) {
  const t = useT();
  const state = useMatrixUrlState();
  const view = useMatrixView();
  const card = useRef<HTMLDivElement>(null);
  const boxWidth = useElementWidth(card);
  const paths = lists.catalogControlPaths;
  const path = paths.find((p) => p === state.path) ?? paths[0]!;
  const allGroups = useMemo(() => groupCatalogFunctions(data.functions), [data.functions]);
  // A group in the address that is not there (any more) means all of them.
  const group = allGroups.find((g) => g.groupName === state.group)?.groupName ?? null;

  // A filter or order of a function that is gone would hide models without a column that says why.
  const filters = useMemo(
    () => ofKnownCatalogFunctions(state.values, data.functions),
    [state.values, data.functions],
  );
  const sort = useMemo(
    () => ofKnownCatalogFunctions(state.sort ? [state.sort] : [], data.functions)[0] ?? null,
    [state.sort, data.functions],
  );
  const { model, markets, ids, fn } = state;
  const candidates = useMemo(
    () => filterCatalogMatrixModels(data.models, { q: model.text, markets, ids }),
    [data.models, model.text, markets, ids],
  );
  const models = useMemo(
    () => sortCatalogByValue(filterCatalogByValues(candidates, filters), sort),
    [candidates, filters, sort],
  );
  const counts = useMemo(
    () =>
      functionCounts(
        candidates,
        filters,
        data.functions.map((f) => f.id),
        path,
      ),
    [candidates, filters, data.functions, path],
  );

  const matching = useMemo(
    () => filterCatalogFunctions(data.functions, { q: fn.text, groupName: group }),
    [data.functions, fn.text, group],
  );
  const showFound = ids !== '';
  const canEdit = useCanEditCatalog();
  const selection = useModelSelection(data.models, models);
  const [editing, setEditing] = useState(false);
  const [planning, appPlan] = useDisclosure();
  const limits = useOptions().data?.limits.catalog;
  const { hidden, pinned } = view;
  const layout = useMemo(
    () =>
      matrixLayout({
        groups: groupCatalogFunctions(matching.filter((f) => !hidden.has(functionColumnId(f.id)))),
        pinned,
        showFound,
        boxWidth,
        total: data.models.length,
      }),
    [matching, hidden, pinned, showFound, boxWidth, data.models.length],
  );
  const noColumns = layout.groups.length === 0;

  // Hiding the last column from its heading takes the table away, and the focus with it.
  const hidLast = useRef(false);
  const hideColumn = (columnId: string) => {
    hidLast.current = layout.columns.filter((c) => c.fn).length === 1;
    view.toggleHidden(columnId);
  };
  const focusAfterLast = (button: HTMLButtonElement | null) => {
    if (button && hidLast.current) button.focus();
    hidLast.current = false;
  };

  return (
    <Card
      ref={card}
      className="-mt-3 gap-0 overflow-hidden py-0 lg:max-h-[max(420px,calc(100dvh-132px))]"
    >
      <MatrixFilterBar
        models={data.models}
        groups={allGroups}
        group={group}
        filters={filters}
        sort={sort}
        specValues={lists.catalogSpecValues}
        state={state}
        actions={
          <>
            <MatrixViewMenu
              view={view}
              groups={allGroups}
              layout={layout}
              showFound={showFound}
              group={group}
              onGroup={state.setGroup}
            />
            <MatrixExportButton
              disabled={models.length === 0 || matching.length === 0}
              view={{
                q: model.text,
                markets,
                ids,
                groupName: group,
                functionQ: fn.text,
                values: filters,
                sort,
                path,
              }}
            />
            <SegmentedControl
              aria-label={t('Control path')}
              size="default"
              value={path}
              onChange={state.setPath}
              options={paths.map((p) => ({ value: p, label: CONTROL_PATH_TEXTS[p].toggle }))}
            />
          </>
        }
      />
      {selection.selected.length > 0 && (
        <MatrixSelectionBar
          selected={selection.selected}
          hidden={selection.hidden}
          maxCompare={limits?.maxCompareModels}
          onSetAppSupport={canEdit ? appPlan.open : undefined}
          onEdit={canEdit ? () => setEditing(true) : undefined}
          onClear={selection.clear}
        />
      )}
      {view.ready && !noColumns && (
        <FunctionMatrix
          models={models}
          layout={layout}
          counts={counts}
          path={path}
          paths={paths}
          specValues={lists.catalogSpecValues}
          ids={ids}
          compact={view.density === 'compact'}
          filters={filters}
          sort={sort}
          pinned={pinned}
          onToggleValue={state.toggleValue}
          onSort={state.setSort}
          onTogglePin={view.togglePin}
          onHide={hideColumn}
          selection={selection}
        />
      )}
      {(models.length === 0 || noColumns) && (
        <div className="border-t">
          {noColumns && matching.length > 0 ? (
            <EmptyState
              compact
              icon={ICON}
              title={t('All columns that match are hidden')}
              action={
                <Button
                  ref={focusAfterLast}
                  variant="outline"
                  onClick={() =>
                    view.setHidden(
                      matching.map((f) => functionColumnId(f.id)),
                      false,
                    )
                  }
                >
                  {t('Show these columns')}
                </Button>
              }
            />
          ) : (
            <EmptyState
              compact
              icon={ICON}
              title={noColumns ? t('No functions match') : t('No models match')}
              action={
                <Button variant="outline" onClick={state.clearFilters}>
                  {t('Clear filters')}
                </Button>
              }
            />
          )}
        </div>
      )}
      <MatrixKey
        values={lists.catalogSpecValues}
        shown={models.length}
        total={data.models.length}
        byId={showFound}
      />
      {planning && (
        <AppPlanModelsSheet
          modelIds={selection.selected.map((m) => m.id)}
          onClose={appPlan.close}
        />
      )}
      {editing && limits && (
        <BulkSpecSheet
          initial={() => takeSnapshot(selection.selected, data.functions)}
          inUse={data.models}
          paths={paths}
          specValues={lists.catalogSpecValues}
          limit={limits.maxBulkSpecChanges}
          onClose={() => setEditing(false)}
        />
      )}
    </Card>
  );
}
