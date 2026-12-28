'use client';

import type { CatalogModelDTO, CatalogStaleAppSupportDTO } from '@tmt/shared';
import { useState } from 'react';
import { QueryState } from '@/components/common/error-alert';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useFormClose, type CloseRef } from '@/hooks/use-close-guard';
import { pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { useCatalogModels } from '@/services/catalog';
import { AppPlanEffects } from './app-plan-effects';
import { AppPlanFields, AppPlanNotices } from './app-plan-fields';
import { staleSupportText } from './app-support-texts';
import { useAppPlan, type PlanModel } from './use-app-plan';

/**
 * The side panel "Set app support" of the ticked models: one new plan, and what it does to each of
 * them before anything is saved. It needs only ids and codes (Function support has no app support):
 * the models are read when it opens, and it shows and sends those values; one that is retired or
 * deleted by then is left out by name. Mounted only while it is open.
 */
export function AppPlanModelsSheet({
  chosen: ticked,
  onClose,
}: {
  chosen: readonly Pick<CatalogModelDTO, 'id' | 'code'>[];
  onClose: () => void;
}) {
  const query = useCatalogModels({ fresh: true });
  const { closeRef, requestClose } = useFormClose(onClose);
  // The page behind drops the same models from its ticks once the new list is there.
  const [chosen] = useState(ticked);
  const [models, setModels] = useState<readonly CatalogModelDTO[]>();
  // Read once: what comes later is somebody else's save, which the server answers with a 409. A list
  // of before is not taken when the reading fails.
  if (!models && query.data && !query.isFetching && !query.isError) {
    const ids = new Set(chosen.map((m) => m.id));
    setModels(query.data.filter((m) => m.retiredAt === null && ids.has(m.id)));
  }
  return (
    <Sheet open onOpenChange={(open) => !open && requestClose()}>
      <SheetContent className="w-full gap-0 bg-card sm:max-w-[640px]">
        {models ? (
          <ModelsPlan
            opened={models}
            gone={chosen.filter((c) => !models.some((m) => m.id === c.id))}
            closeRef={closeRef}
            onClose={onClose}
          />
        ) : (
          <>
            <PanelHead count={chosen.length} />
            <div className="px-6 py-4">
              <QueryState query={{ ...query, isPending: query.isFetching }}>{null}</QueryState>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function PanelHead({ count }: { count: number }) {
  const t = useT();
  return (
    <div className="px-6 pt-5 pr-12">
      <SheetTitle className="text-lg">
        {t('Set app support of {models}', { models: pluralize(count, 'model') })}
      </SheetTitle>
      <SheetDescription>
        {t('One new plan for all of them. The reason is kept in the history of each model.')}
      </SheetDescription>
    </div>
  );
}

function ModelsPlan({
  opened,
  gone,
  closeRef,
  onClose,
}: {
  opened: readonly PlanModel[];
  /** Ticked, but not in use any more when the panel opened. */
  gone: readonly Pick<PlanModel, 'code'>[];
  closeRef: CloseRef;
  onClose: () => void;
}) {
  const t = useT();
  const plan = useAppPlan({ opened, gone, several: true, onClose, closeRef });
  const { conflict } = plan;
  return (
    <>
      <PanelHead count={plan.models.length} />
      <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4">
        {plan.models.length > 0 && (
          <AppPlanFields
            plan={plan}
            reasonWhy={
              plan.needsReason
                ? t(
                    'A reason is needed, because this changes a plan or status that is set already.',
                  )
                : null
            }
          />
        )}
        <AppPlanNotices
          plan={plan}
          newValues={conflict?.newest ? staleValues(conflict.stale, conflict.newest, t) : null}
        />
        {plan.models.length > 0 ? (
          <AppPlanEffects models={plan.models} picked={plan.picked} />
        ) : (
          <p className="text-sm text-muted-foreground">
            {t('None of the chosen models is in use any more.')}
          </p>
        )}
      </div>
      <div className="flex flex-wrap justify-end gap-3 border-t px-6 py-4">
        <Button variant="outline" disabled={plan.busy} onClick={plan.requestClose}>
          {t('Cancel')}
        </Button>
        <Button loading={plan.busy} disabled={!plan.canSave} onClick={plan.submit}>
          {plan.changing > 0
            ? t('Save {changes}', { changes: pluralize(plan.changing, 'change') })
            : t('Save')}
        </Button>
      </div>
    </>
  );
}

/** Each model that somebody else changed: what is there now, by whom and when. */
function staleValues(
  stale: readonly CatalogStaleAppSupportDTO[],
  newest: readonly PlanModel[],
  t: TFunction,
) {
  const now = new Map(newest.map((m) => [m.id, m.appSupport]));
  return stale.map((change) => ({
    label: change.code,
    value: staleSupportText(change, now.get(change.modelId) ?? null, t),
  }));
}
