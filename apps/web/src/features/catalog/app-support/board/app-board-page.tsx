'use client';

import {
  appBoard,
  type AppVersionDTO,
  type CatalogMarketStatus,
  type CatalogModelDTO,
} from '@tmt/shared';
import { CalendarRange, ListOrdered } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useModalTarget } from '@/hooks/use-modal-target';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogModels } from '@/services/catalog';
import { useOptions } from '@/services/options';
import { ModelSelectionBar } from '../../model-selection-bar';
import { useCanEditCatalog } from '../../use-catalog-rights';
import { useModelSelection } from '../../use-model-selection';
import { AppPlanModelsSheet } from '../app-plan-models-sheet';
import { AppPlanSheet } from '../app-plan-sheet';
import { AppVersionsDialog } from '../app-versions-dialog';
import { SetAppSupportButton } from '../set-app-support-button';
import { useConfirmSupport } from '../use-confirm-support';
import { AppBoard } from './app-board';
import type { BoardActions } from './app-board-card';
import { AppBoardFilterBar } from './app-board-filter-bar';
import { useAppBoardUrlState } from './use-app-board-url-state';

const ICON = <CalendarRange className="size-6" strokeWidth={1.6} />;

/**
 * Route `/catalog/app-support`: which models the app supports, and in which version the rest are
 * planned. From `lg` up the page keeps to the height of the window (the space of the shell is taken
 * back with the negative margins), so that only the board scrolls.
 */
export function AppBoardPage() {
  const t = useT();
  const models = useCatalogModels();
  const versions = useAppVersions();
  const options = useOptions();
  const [versionsOpen, versionList] = useDisclosure();
  const loading = [models, versions, options].find((query) => !query.data);
  const limits = options.data?.limits.catalog;
  return (
    <div className="lg:-mb-9">
      <PageHeader
        title="App support plan"
        help="catalog-app-support"
        subtitle="Which AC models the app supports, and in which version the rest are planned."
        actions={
          <Button variant="outline" onClick={versionList.open}>
            <ListOrdered /> {t('App versions')}
          </Button>
        }
      />
      {models.data && versions.data && options.data && limits ? (
        <BoardCard
          all={models.data}
          versions={versions.data}
          statuses={options.data.values.catalogMarketStatuses}
          supportedShown={limits.boardCardsShown}
        />
      ) : (
        <Card className="py-0">
          <QueryState query={loading ?? models}>{null}</QueryState>
        </Card>
      )}
      {versionsOpen && <AppVersionsDialog onClose={versionList.close} />}
    </div>
  );
}

function BoardCard({
  all,
  versions,
  statuses,
  supportedShown,
}: {
  all: readonly CatalogModelDTO[];
  versions: readonly AppVersionDTO[];
  statuses: readonly CatalogMarketStatus[];
  supportedShown: number;
}) {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const state = useAppBoardUrlState(statuses);
  const { filter } = state;
  const [showsAll, setShowsAll] = useState(false);
  const inUse = useMemo(() => all.filter((m) => m.retiredAt === null), [all]);
  const columns = useMemo(
    () => appBoard(inUse, versions, filter, showsAll ? null : supportedShown),
    [inUse, versions, filter, showsAll, supportedShown],
  );
  const drawn = useMemo(() => columns.flatMap((c) => c.shown), [columns]);
  const { ids, selected, hidden, set, clear } = useModelSelection(inUse, drawn, 'appBoard');
  const { opened, target, key, open, close } = useModalTarget<CatalogModelDTO>();
  const [bulkOpen, bulk] = useDisclosure();
  const confirm = useConfirmSupport();
  const actions = useMemo<BoardActions | null>(
    () => (canEdit ? { change: open, confirm, tick: set } : null),
    [canEdit, open, confirm, set],
  );

  if (inUse.length === 0)
    return (
      <Card className="py-0">
        <EmptyState
          icon={ICON}
          title="No AC models yet"
          description={
            canEdit
              ? t('Add the first model. Every project can then use it.')
              : t('A lead or manager adds the models.')
          }
          action={
            canEdit && (
              <Button asChild variant="outline">
                <Link href={routes.catalog}>{t('AC models')}</Link>
              </Button>
            )
          }
        />
      </Card>
    );
  const found = columns.reduce((sum, c) => sum + c.models.length, 0);
  return (
    <Card className="gap-0 overflow-hidden py-0 lg:h-[max(420px,calc(100dvh-184px))]">
      <AppBoardFilterBar models={inUse} statuses={statuses} state={state} />
      {canEdit && selected.length > 0 && (
        <ModelSelectionBar count={selected.length} hidden={hidden} onClear={clear}>
          <SetAppSupportButton count={selected.length} onClick={bulk.open} />
        </ModelSelectionBar>
      )}
      <div className="flex min-h-0 flex-1 flex-col border-t p-4">
        {found === 0 ? (
          <EmptyState
            compact
            icon={ICON}
            title={t('No models match')}
            action={
              <Button variant="outline" onClick={state.clearFilters}>
                {t('Clear filters')}
              </Button>
            }
          />
        ) : (
          <AppBoard
            columns={columns}
            ticks={ids}
            activeId={opened ? (target?.id ?? null) : null}
            actions={actions}
            supportedShown={supportedShown}
            showsAll={showsAll}
            onShowAll={setShowsAll}
          />
        )}
      </div>
      <p role="status" className="sr-only">
        {t('{shown} of {models}', { shown: found, models: pluralize(inUse.length, 'model') })}
      </p>
      {opened && target && <AppPlanSheet key={key} model={target} onClose={close} />}
      {bulkOpen && <AppPlanModelsSheet chosen={selected} onClose={bulk.close} />}
    </Card>
  );
}
