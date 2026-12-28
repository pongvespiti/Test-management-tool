'use client';

import type { CatalogModelDetailDTO } from '@tmt/shared';
import { useMemo, useRef } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { useModalTarget } from '@/hooks/use-modal-target';
import { useAppVersions } from '@/services/app-versions';
import { useCatalogHistory } from '@/services/catalog';
import { AppChangeTable } from './app-support/app-change-table';
import { planChanges } from './app-support/app-plan-changes';
import { AppPlanSheet } from './app-support/app-plan-sheet';
import { AppSupportCard } from './app-support/app-support-card';
import { AppTimeline } from './app-support/app-timeline';
import { appTimeline } from './app-support/app-timeline-model';
import { AppVersionsDialog } from './app-support/app-versions-dialog';
import { useConfirmSupport } from './app-support/use-confirm-support';
import { MarketStatusCard } from './market-status-card';

/** Tab "Status and app plan": the market status, the app support, its timeline and its changes. */
export function StatusTab({
  model,
  canEdit,
  onEdit,
}: {
  model: CatalogModelDetailDTO;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const history = useCatalogHistory({ modelId: model.id });
  const versions = useAppVersions();
  const changes = useMemo(() => planChanges(history.data ?? []), [history.data]);
  const timeline = useMemo(
    () => versions.data && appTimeline(versions.data, model.appSupport, changes),
    [versions.data, model.appSupport, changes],
  );
  const plan = useModalTarget<null>();
  const versionList = useModalTarget<null>();
  const confirm = useConfirmSupport();
  const table = useRef<HTMLDivElement>(null);
  const mayChange = canEdit && !model.retiredAt;
  return (
    <div className="flex flex-col gap-4">
      <div className="grid items-stretch gap-4 lg:grid-cols-2">
        <MarketStatusCard model={model} onEdit={canEdit ? onEdit : undefined} />
        <AppSupportCard
          model={model}
          onChange={mayChange ? () => plan.open(null) : undefined}
          onVersions={() => versionList.open(null)}
          onConfirm={mayChange ? () => confirm([model]) : undefined}
        />
      </div>
      <QueryState query={history}>
        <QueryState query={versions}>
          {timeline && <AppTimeline timeline={timeline} support={model.appSupport} />}
        </QueryState>
        <AppChangeTable ref={table} changes={changes} />
      </QueryState>
      {versionList.opened && <AppVersionsDialog onClose={versionList.close} />}
      {plan.opened && (
        <AppPlanSheet key={plan.key} model={model} allChanges={table} onClose={plan.close} />
      )}
    </div>
  );
}
