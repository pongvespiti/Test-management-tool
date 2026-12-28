'use client';

import type { CatalogModelDetailDTO } from '@tmt/shared';
import { AirVent, Plus } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { MonoId } from '@/components/common/mono-id';
import { PageHeader } from '@/components/common/page-header';
import { RowMenu } from '@/components/common/row-menu';
import { UnderlineTabs } from '@/components/common/underline-tabs';
import { Button } from '@/components/ui/button';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useT } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useCatalogModel } from '@/services/catalog';
import { ApiError } from '@/services/client';
import { AddClassDialog } from './add-class-dialog';
import { AppSupportPill } from './app-support/app-support-pill';
import { classesInUse, sizesText } from './class-status-model';
import { ClassesTab } from './classes-tab';
import { FunctionsTab } from './functions-tab';
import { HistoryTab } from './history-tab';
import { MarketStatusPill } from './market-status-pill';
import { MissingPill } from './missing-pill';
import { ModelFacts } from './model-facts';
import { ModelFormDialog } from './model-form-dialog';
import { ModelRunsButton } from './model-runs-button';
import { RetiredPill } from './retired-pill';
import { ServerTab } from './server/server-tab';
import { StatusTab } from './status-tab';
import { useModelActions } from './use-catalog-actions';
import { useCanEditCatalog } from './use-catalog-rights';

const TABS = [
  { id: 'functions', label: 'Functions' },
  { id: 'classes', label: 'Classes and SW/EEPROM' },
  { id: 'status', label: 'Status and app plan' },
  { id: 'server', label: 'Server features' },
  { id: 'history', label: 'History' },
] as const;

/**
 * Route `/catalog/[modelId]?tab=functions|classes|status|server|history` (functions without
 * `tab`), the server features also with `market`, the history with `view` and `class`. `modelId` null = not a number.
 */
export function ModelPage({ modelId }: { modelId: number | null }) {
  const query = useCatalogModel(modelId, { fresh: true });
  const missing =
    modelId === null || (query.error instanceof ApiError && query.error.status === 404);
  if (missing) return <ModelMissing />;
  // With a record at hand a failed refresh must not take away the page and an open dialog.
  if (query.data) return <ModelView model={query.data} />;
  return <QueryState query={query}>{null}</QueryState>;
}

function ModelMissing() {
  const t = useT();
  return (
    <EmptyState
      icon={<AirVent className="size-6" strokeWidth={1.6} />}
      title={t('Model not found')}
      description={t('This model does not exist or was deleted.')}
      action={
        <Button asChild variant="outline">
          <Link href={routes.catalog}>{t('Back to AC models')}</Link>
        </Button>
      }
    />
  );
}

function ModelView({ model }: { model: CatalogModelDetailDTO }) {
  const [params] = useUrlSearchParams();
  const tab = TABS.find((x) => x.id === params.get('tab'))?.id ?? 'functions';
  const canEdit = useCanEditCatalog();
  const editor = useModalTarget<CatalogModelDetailDTO>();
  const adding = useModalTarget<null>();
  const edit = () => editor.open(model);
  // "History of this class" is chosen in a menu that is gone on the next tab: the focus would be lost.
  useEffect(() => {
    if (document.activeElement === document.body)
      document.querySelector('main')?.focus({ preventScroll: true });
  }, [tab]);
  const addClass = () => adding.open(null);

  return (
    <>
      <ModelHeader
        model={model}
        canEdit={canEdit}
        onEdit={edit}
        onAddClass={tab === 'classes' ? addClass : undefined}
      />
      {/* Under the header, so that a long note does not push its buttons down. */}
      {model.remark && (
        <p className="-mt-4 mb-6 max-w-[80ch] text-sm text-muted-foreground [overflow-wrap:anywhere]">
          {model.remark}
        </p>
      )}
      <UnderlineTabs
        label="Model sections"
        active={tab}
        tabs={TABS.map(({ id, label }) => ({
          id,
          label,
          href: routes.catalogModel(model.id, id),
          waiting: id === 'classes' ? model.waiting : undefined,
        }))}
      />
      {tab === 'functions' && <FunctionsTab model={model} canEdit={canEdit} />}
      {tab === 'classes' && <ClassesTab model={model} canEdit={canEdit} onAdd={addClass} />}
      {tab === 'status' && <StatusTab model={model} canEdit={canEdit} onEdit={edit} />}
      {tab === 'server' && <ServerTab model={model} />}
      {tab === 'history' && <HistoryTab model={model} />}
      {editor.opened && (
        <ModelFormDialog key={editor.key} model={editor.target} onClose={editor.close} />
      )}
      {adding.opened && <AddClassDialog key={adding.key} model={model} onClose={adding.close} />}
    </>
  );
}

/** Code, reference number and status; below it markets, gen and the classes in use. */
function ModelHeader({
  model,
  canEdit,
  onEdit,
  onAddClass,
}: {
  model: CatalogModelDetailDTO;
  canEdit: boolean;
  onEdit: () => void;
  /** Left out on the tabs where the button does not belong. */
  onAddClass?: () => void;
}) {
  const t = useT();
  const actions = useModelActions();
  const sizes = sizesText(classesInUse(model.classes));
  return (
    <PageHeader
      breadcrumbs={[
        { label: 'AC models', href: routes.catalog },
        { label: <span>{model.code}</span> },
      ]}
      title={<span className="font-mono">{model.code}</span>}
      help="catalog-model"
      meta={
        <span className="flex flex-wrap items-center gap-2.5">
          <MonoId>{model.refNo}</MonoId>
          <MarketStatusPill status={model.marketStatus} />
          <AppSupportPill support={model.appSupport} />
          {model.retiredAt && <RetiredPill />}
          {model.missingSince && <MissingPill since={model.missingSince} />}
        </span>
      }
      subtitle={
        <span className="flex flex-wrap gap-x-6 gap-y-1">
          <span>{model.markets.join(', ')}</span>
          <span>{model.gen}</span>
          {sizes && (
            <span>
              {t('Classes')} <b className="font-semibold text-foreground">{sizes}</b>
            </span>
          )}
          <ModelRunsButton model={model} />
          <ModelFacts model={model} />
        </span>
      }
      actions={
        canEdit && (
          <>
            {onAddClass && (
              <Button onClick={onAddClass}>
                <Plus /> {t('Add class')}
              </Button>
            )}
            <RowMenu
              name={model.code}
              items={[
                { label: 'Edit details|model', onSelect: onEdit },
                {
                  label: 'Retire',
                  visible: !model.retiredAt,
                  onSelect: () => actions.retire(model),
                },
                {
                  label: 'Restore',
                  visible: model.retiredAt !== null,
                  onSelect: () => void actions.restore(model),
                },
                {
                  label: 'Delete',
                  destructive: true,
                  // A class with a set or a request is in use, so the model can only be retired.
                  visible: model.classes.every((c) => c.canDelete),
                  onSelect: () => actions.remove(model),
                },
              ]}
            />
          </>
        )
      }
    />
  );
}
