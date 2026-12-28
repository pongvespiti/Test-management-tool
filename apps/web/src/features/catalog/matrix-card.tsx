'use client';

import {
  catalogMarketChoices,
  filterCatalogByValues,
  filterCatalogFunctions,
  filterCatalogMatrixModels,
  groupCatalogFunctions,
  ofKnownCatalogFunctions,
  sortCatalogByValue,
  type AppVersionDTO,
  type CatalogFunctionMatrixDTO,
  type CatalogServerSupportDTO,
} from '@tmt/shared';
import { Grid3x3 } from 'lucide-react';
import { useMemo, useRef, useState } from 'react';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useElementWidth } from '@/hooks/use-element-width';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useT } from '@/lib/i18n';
import { useOptions } from '@/services/options';
import { AppPlanModelsSheet } from './app-support/app-plan-models-sheet';
import { takeSnapshot } from './bulk-spec-model';
import { BulkSpecSheet } from './bulk-spec-sheet';
import { FunctionMatrix, type MatrixHandle, type OpenedServerCell } from './function-matrix';
import { functionColumnId, matrixLayout, serverColumnId } from './matrix-columns';
import { MatrixEmpty } from './matrix-empty';
import { MatrixExportButton } from './matrix-export-button';
import { MatrixFilterBar } from './matrix-filter-bar';
import { MatrixKey } from './matrix-key';
import { MatrixSelectionBar } from './matrix-selection-bar';
import { functionCounts } from './matrix-rows';
import { MatrixViewMenu } from './matrix-view-menu';
import { useMatrixServer, useServerColumns } from './server/matrix-server';
import { MatrixServerKey } from './server/matrix-server-key';
import { MatrixServerPanel } from './server/matrix-server-panel';
import { ServerModelsSheet } from './server/server-models-sheet';
import { versionFilterField } from './server/version-filter';
import { CONTROL_PATH_TEXTS } from './spec-texts';
import { useCanEditCatalog, useCanEditServerFeatures } from './use-catalog-rights';
import { useMatrixUrlState } from './use-matrix-url-state';
import { useMatrixView } from './use-matrix-view';
import { useModelSelection } from './use-model-selection';

export interface MatrixProps {
  data: CatalogFunctionMatrixDTO;
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
  lists: NonNullable<ReturnType<typeof useOptions>['data']>['values'];
}

export const MATRIX_ICON = <Grid3x3 className="size-6" strokeWidth={1.6} />;

/** The toolbar, the table and its key, and the panels that open from them. */
export function MatrixCard({ data, support, versions, lists }: MatrixProps) {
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
  const allMarkets = useMemo(() => catalogMarketChoices(data.models), [data.models]);
  const showFound = ids !== '';
  const canEdit = useCanEditCatalog();
  const canEditServer = useCanEditServerFeatures();
  const { features } = support;
  const version = versions.find((v) => v.id === state.versionId && !v.retired) ?? null;
  const server = useMatrixServer({
    models: data.models,
    support,
    versions,
    markets,
    versionId: version?.id ?? null,
  });
  const serverColumns = useServerColumns(server, canEditServer);
  const selection = useModelSelection(data.models, models);
  const [editing, setEditing] = useState(false);
  const [planning, appPlan] = useDisclosure();
  const [settingServer, serverPlan] = useDisclosure();
  const serverCell = useModalTarget<OpenedServerCell>();
  const table = useRef<MatrixHandle>(null);
  const limits = useOptions().data?.limits.catalog;
  const { hidden, pinned } = view;
  const layout = useMemo(
    () =>
      matrixLayout({
        groups: groupCatalogFunctions(matching.filter((f) => !hidden.has(functionColumnId(f.id)))),
        server: serverColumns.filter((c) => !hidden.has(serverColumnId(c.feature.id))),
        pinned,
        showFound,
        boxWidth,
        total: data.models.length,
      }),
    [matching, serverColumns, hidden, pinned, showFound, boxWidth, data.models.length],
  );
  const noColumns = layout.groups.length === 0;
  // Without a function there is nothing that a search could bring back.
  const onlyHidden = noColumns && (matching.length > 0 || data.functions.length === 0);
  const serverShown = layout.columns.some((c) => c.kind === 'server');

  // Hiding the last column from its heading takes the table away, and the focus with it.
  const hidLast = useRef(false);
  const hideColumn = (columnId: string) => {
    hidLast.current = layout.groups.length === 1 && layout.groups[0]!.size === 1;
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
        serverShown={serverShown}
        versionField={
          features.length > 0
            ? versionFilterField({ versions, version, onChange: state.setVersion })
            : null
        }
        actions={
          <>
            <MatrixViewMenu
              view={view}
              groups={allGroups}
              features={features}
              layout={layout}
              showFound={showFound}
              group={group}
              onGroup={state.setGroup}
              onGoToServer={() => table.current?.goToServer()}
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
          versionId={version?.id ?? null}
          onSetAppSupport={canEdit ? appPlan.open : undefined}
          onSetServerFeature={canEditServer ? serverPlan.open : undefined}
          onEdit={canEdit ? () => setEditing(true) : undefined}
          onClear={selection.clear}
        />
      )}
      {!noColumns && matching.length === 0 && data.functions.length > 0 && (
        <div className="flex items-center gap-3 border-t px-4 py-1.5 text-sm">
          <p role="status">{t('No functions match')}</p>
          <Button size="sm" variant="outline" onClick={state.clearFilters}>
            {t('Clear filters')}
          </Button>
        </div>
      )}
      {view.ready && !noColumns && (
        <FunctionMatrix
          ref={table}
          server={server}
          canEditServer={canEditServer}
          onOpenServer={serverCell.open}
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
        <MatrixEmpty
          icon={MATRIX_ICON}
          title={
            !noColumns
              ? t('No models match')
              : onlyHidden
                ? t('All columns that match are hidden')
                : t('No functions match')
          }
          buttonRef={focusAfterLast}
          onShowColumns={
            onlyHidden
              ? () =>
                  view.setHidden(
                    [
                      ...matching.map((f) => functionColumnId(f.id)),
                      ...features.map((f) => serverColumnId(f.id)),
                    ],
                    false,
                  )
              : undefined
          }
          onClear={state.clearFilters}
        />
      )}
      <MatrixKey
        values={data.functions.length > 0 ? lists.catalogSpecValues : []}
        shown={models.length}
        total={data.models.length}
        byId={showFound}
        server={
          serverShown && (
            <MatrixServerKey server={server} versions={versions} market={allMarkets[0]} />
          )
        }
      />
      {serverCell.opened && serverCell.target && (
        <MatrixServerPanel
          key={serverCell.key}
          cell={serverCell.target}
          models={data.models}
          support={support}
          versions={versions}
          onClose={serverCell.close}
        />
      )}
      {settingServer && (
        <ServerModelsSheet chosen={selection.selected} onClose={serverPlan.close} />
      )}
      {planning && <AppPlanModelsSheet chosen={selection.selected} onClose={appPlan.close} />}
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
