'use client';

import {
  CATALOG_APP_NOT_SET,
  filterCatalogModels,
  isCatalogModelListed,
  type CatalogAppChoice,
  type CatalogMarketStatus,
  type CatalogServerFeatureRefDTO,
} from '@tmt/shared';
import { AirVent, FileUp, ListTree, Plus } from 'lucide-react';
import Link from 'next/link';
import { useMemo } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { PageHeader } from '@/components/common/page-header';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch } from '@/hooks/use-url-text-param';
import { pluralize } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogModels } from '@/services/catalog';
import { useServerSupport } from '@/services/catalog-server';
import { useOptions } from '@/services/options';
import { ClassChipsKey } from './class-chips';
import { CatalogFilterBar } from './catalog-filter-bar';
import { isFilteringCatalog, sortCatalogModels } from './catalog-list-model';
import { CatalogSummary } from './catalog-summary';
import { CatalogTable } from './catalog-table';
import { LastImport } from './last-import';
import { ManageListsDialog } from './manage-lists-dialog';
import { ModelFormDialog } from './model-form-dialog';
import { modelsServer } from './server/models-server';
import { useCanEditCatalog } from './use-catalog-rights';
import { useCatalogUrlState } from './use-catalog-url-state';

const NO_STATUSES: CatalogMarketStatus[] = [];
const NO_FEATURES: CatalogServerFeatureRefDTO[] = [];
const ICON = <AirVent className="size-6" strokeWidth={1.6} />;

/** Route `/catalog`: the AC models all projects share. */
export function CatalogPage() {
  const t = useT();
  const canEdit = useCanEditCatalog();
  const lists = useOptions().data?.values;
  const statuses = lists?.catalogMarketStatuses ?? NO_STATUSES;
  const appChoices = useMemo<CatalogAppChoice[]>(
    () => (lists ? [...lists.catalogAppStatuses, CATALOG_APP_NOT_SET] : []),
    [lists],
  );
  const models = useCatalogModels();
  const support = useServerSupport();
  const versions = useAppVersions();
  // The list needs all three: without the server values its filter would find nothing.
  const query = [models, support, versions].find((q) => !q.data) ?? models;
  const server = useMemo(
    () =>
      models.data && support.data && versions.data
        ? modelsServer(models.data, support.data, versions.data)
        : undefined,
    [models.data, support.data, versions.data],
  );
  const state = useCatalogUrlState(statuses, appChoices, server?.features ?? NO_FEATURES);
  const adding = useModalTarget<null>();
  const [listsOpen, manageLists] = useDisclosure();
  // `?lists=functions`: the link of a dialog that misses a function.
  const [params] = useUrlSearchParams();
  const patchUrl = useUrlPatch();
  const listsLinked = canEdit && params.get('lists') === 'functions';

  const { filter, sort } = state;
  const all = server && models.data;
  const visible = useMemo(
    () =>
      sortCatalogModels(filterCatalogModels(all ?? [], filter, server?.placeOf), sort, statuses),
    [all, server, filter, sort, statuses],
  );
  const empty = all?.length === 0;
  /** Without other filters. The filter "Retired models" lists those instead of the models in use. */
  const listed = (all ?? []).filter((m) => isCatalogModelListed(m, filter)).length;

  return (
    <>
      <PageHeader
        title="AC models"
        help="catalog"
        subtitle={
          empty ? (
            t('One list for all projects. No AC models yet.')
          ) : (
            <>
              {t('One list for all projects.')}
              <LastImport />
            </>
          )
        }
        actions={
          canEdit && (
            <>
              <Button variant="outline" onClick={manageLists.open}>
                <ListTree /> {t('Manage lists')}
              </Button>
              <Button asChild variant="outline">
                <Link href={routes.catalogImport}>
                  <FileUp /> {t('Import from Excel')}
                </Link>
              </Button>
              <Button onClick={() => adding.open(null)}>
                <Plus /> {t('Add model')}
              </Button>
            </>
          )
        }
      />
      {all && !empty && (
        <CatalogSummary models={all} appChoices={appChoices} onShow={state.showOnly} />
      )}
      <Card className="gap-0 overflow-hidden py-0">
        {!empty && (
          <CatalogFilterBar
            models={all}
            server={server}
            statuses={statuses}
            appChoices={appChoices}
            state={state}
          />
        )}
        <div className={empty ? undefined : 'border-t'}>
          <QueryState query={query}>
            {empty ? (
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
                    <Button variant="outline" onClick={() => adding.open(null)}>
                      <Plus /> {t('Add model')}
                    </Button>
                  )
                }
              />
            ) : visible.length === 0 ? (
              <EmptyState
                compact
                icon={ICON}
                title={t('No models match')}
                action={
                  isFilteringCatalog(filter) && (
                    <Button variant="outline" onClick={state.clearFilters}>
                      {t('Clear filters')}
                    </Button>
                  )
                }
              />
            ) : (
              server && (
                <CatalogTable
                  models={visible}
                  server={server}
                  ids={filter.ids}
                  sort={sort}
                  onSort={state.setSort}
                />
              )
            )}
          </QueryState>
        </div>
        <div
          className={
            all && !empty
              ? 'flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t px-5 py-3 text-[13px] text-muted-foreground'
              : 'sr-only'
          }
        >
          <p role="status">
            {all &&
              !empty &&
              t('{shown} of {models}', {
                shown: visible.length,
                models: pluralize(listed, 'model'),
              })}
          </p>
          {visible.length > 0 && <ClassChipsKey filtered={filter.ids !== ''} />}
        </div>
      </Card>
      {adding.opened && <ModelFormDialog key={adding.key} model={null} onClose={adding.close} />}
      {(listsOpen || listsLinked) && (
        <ManageListsDialog
          tab={listsLinked ? 'functions' : 'server'}
          onClose={() => {
            manageLists.close();
            if (listsLinked) patchUrl({ lists: null });
          }}
        />
      )}
    </>
  );
}
