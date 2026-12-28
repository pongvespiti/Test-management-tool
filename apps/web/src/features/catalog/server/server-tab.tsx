'use client';

import {
  catalogAppNow,
  serverClasses,
  serverContext,
  type AppVersionDTO,
  type CatalogModelDetailDTO,
  type CatalogServerFeatureRefDTO,
  type CatalogServerSupportDTO,
} from '@tmt/shared';
import { ListChecks, Server } from 'lucide-react';
import Link from 'next/link';
import { useId, useMemo } from 'react';
import { EmptyState } from '@/components/common/empty-state';
import { QueryState } from '@/components/common/error-alert';
import { SegmentedControl } from '@/components/common/list-controls';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { useDisclosure } from '@/hooks/use-disclosure';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useUrlSearchParams } from '@/hooks/use-url-search-params';
import { useUrlPatch } from '@/hooks/use-url-text-param';
import { formatDate, formatDateTime } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogHistory } from '@/services/catalog';
import { useServerSupport } from '@/services/catalog-server';
import { ManageListsDialog } from '../manage-lists-dialog';
import { useCanEditServerFeatures } from '../use-catalog-rights';
import { lastServerChange } from './last-change';
import { ServerTeamBanner } from './server-banner';
import { ServerEditSheet } from './server-edit-sheet';
import { ServerFeatureTable } from './server-feature-table';

const ICON = <Server className="size-6" strokeWidth={1.6} />;
/** `SegmentedControl` needs a value for "All markets". */
const ALL = 'all';

/** Tab "Server features" (picture 6): for which classes and markets each one is on, since when. */
export function ServerTab({ model }: { model: CatalogModelDetailDTO }) {
  const support = useServerSupport();
  const versions = useAppVersions();
  // With data at hand a failed refresh must not take away the table and an open panel.
  const loading = [support, versions].find((query) => !query.data);
  return (
    <div className="flex flex-col gap-4">
      <ServerTeamBanner />
      <Card className="gap-0 overflow-hidden py-0">
        {support.data && versions.data ? (
          <ServerCard model={model} support={support.data} versions={versions.data} />
        ) : (
          <QueryState query={loading ?? support}>{null}</QueryState>
        )}
      </Card>
    </div>
  );
}

function ServerCard({
  model,
  support,
  versions,
}: {
  model: CatalogModelDetailDTO;
  support: CatalogServerSupportDTO;
  versions: readonly AppVersionDTO[];
}) {
  const t = useT();
  const canEdit = useCanEditServerFeatures();
  const [listsOpen, lists] = useDisclosure();
  const editor = useModalTarget<CatalogServerFeatureRefDTO>();
  const [market, setMarket] = useShownMarket(model);
  const context = useMemo(() => serverContext(versions), [versions]);
  const values = support.models.find((m) => m.modelId === model.id)?.values ?? [];
  const { features } = support;
  const hasClasses = serverClasses(model).length > 0;
  const manage = canEdit && (
    <Button variant="outline" onClick={lists.open}>
      <ListChecks /> {t('Manage features')}
    </Button>
  );
  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 px-5 py-4">
        <div>
          <h2 className="text-base font-semibold">{t('Server features')}</h2>
          <p className="text-[13px] text-muted-foreground">{appNowText(versions, t)}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {model.markets.length > 1 && features.length > 0 && hasClasses && (
            <MarketChoice markets={model.markets} market={market} onChange={setMarket} />
          )}
          {features.length > 0 && manage}
        </div>
      </div>
      <div className="border-t">
        {features.length === 0 ? (
          <EmptyState
            icon={ICON}
            title={t('No server features in use')}
            description={
              canEdit
                ? t('Add a feature to the list, or restore one.')
                : t('The server team, a lead or a manager adds the features.')
            }
            action={manage}
          />
        ) : !hasClasses ? (
          <EmptyState
            icon={ICON}
            title={t('No classes yet')}
            description={t('Add a class first. Values are entered for each class.')}
          />
        ) : (
          <ServerFeatureTable
            model={model}
            features={features}
            values={values}
            context={context}
            market={market}
            onEdit={canEdit && !model.retiredAt ? editor.open : undefined}
          />
        )}
      </div>
      <LastChange modelId={model.id} />
      {listsOpen && <ManageListsDialog tab="server" onClose={lists.close} />}
      {editor.opened && editor.target && (
        <ServerEditSheet
          key={editor.key}
          model={model}
          retired={model.retiredAt !== null}
          feature={editor.target}
          support={support}
          versions={versions}
          onClose={editor.close}
        />
      )}
    </>
  );
}

/** The market of the address; one that the model does not have means all of them. */
function useShownMarket(model: CatalogModelDetailDTO) {
  const [params] = useUrlSearchParams();
  const patch = useUrlPatch();
  const asked = params.get('market');
  const market = model.markets.length > 1 ? (model.markets.find((m) => m === asked) ?? null) : null;
  return [market, (next: string | null) => patch({ market: next })] as const;
}

function MarketChoice({
  markets,
  market,
  onChange,
}: {
  markets: readonly string[];
  market: string | null;
  onChange: (market: string | null) => void;
}) {
  const t = useT();
  const labelId = useId();
  return (
    <div className="flex flex-wrap items-center gap-2.5">
      <span id={labelId} className="text-sm text-muted-foreground">
        {t('Show values for')}
      </span>
      <SegmentedControl
        aria-labelledby={labelId}
        className="max-w-full flex-wrap"
        value={market ?? ALL}
        onChange={(next) => onChange(next === ALL ? null : next)}
        options={[
          { value: ALL, label: 'All markets' },
          ...markets.map((m) => ({ value: m, label: m })),
        ]}
      />
    </div>
  );
}

/** "The app is now 1.1.7. 1.1.8 is planned for Jan 20, 2027."; what is not known is left out. */
function appNowText(versions: readonly AppVersionDTO[], t: TFunction): string {
  const { released, next } = catalogAppNow(versions);
  const planned = next && { version: next.name, date: formatDate(next.targetOn) };
  if (released && planned)
    return t('The app is now {now}. {version} is planned for {date}.', {
      now: released.name,
      ...planned,
    });
  if (released) return t('The app is now {now}.', { now: released.name });
  return planned ? t('{version} is planned for {date}.', planned) : '';
}

/** Who changed a value last, and the way to all changes. Nothing before the first one. */
function LastChange({ modelId }: { modelId: number }) {
  const t = useT();
  const history = useCatalogHistory({ modelId });
  const last = useMemo(() => lastServerChange(history.data ?? []), [history.data]);
  if (!last) return null;
  const values = {
    features: last.featureNames.join(', '),
    sizes: last.sizes.join(', '),
    name: last.user?.displayName ?? t('Unknown'),
    date: formatDateTime(last.at),
  };
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t px-5 py-3 text-[13px]">
      <p className="text-muted-foreground">
        {last.sizes.length === 1
          ? t('Last change: {features} (class {sizes}), {name}, {date}', values)
          : t('Last change: {features} (classes {sizes}), {name}, {date}', values)}
      </p>
      <Link
        href={routes.catalogServerHistory(modelId)}
        className="font-medium text-primary hover:underline"
      >
        {last.count === 1 ? t('See the change') : t('See all {n} changes', { n: last.count })}
      </Link>
    </div>
  );
}
