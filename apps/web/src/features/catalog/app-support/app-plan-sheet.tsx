'use client';

import { appSupportFace, type CatalogModelDTO } from '@tmt/shared';
import { useMemo, useRef, type RefObject } from 'react';
import { Button } from '@/components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useCatalogHistory } from '@/services/catalog';
import { moveText, saveText, supportState } from './app-plan-choice';
import { planChanges } from './app-plan-changes';
import { AppPlanFields, AppPlanNotices } from './app-plan-fields';
import { AppSupportPill } from './app-support-pill';
import { supportText } from './app-support-texts';
import { EarlierChanges } from './earlier-changes';
import { useAppPlan } from './use-app-plan';

/** The side panel "Change the plan" of one model (picture 4b). Mounted only while it is open. */
export function AppPlanSheet({
  model,
  allChanges,
  onClose,
}: {
  model: Pick<CatalogModelDTO, 'id' | 'code' | 'appSupport'>;
  /** The list of all changes when it is on this page; else "See all" leads to the model. */
  allChanges?: RefObject<HTMLElement | null>;
  onClose: () => void;
}) {
  const t = useT();
  const plan = useAppPlan({ opened: [model], onClose });
  const shown = plan.models[0]!;
  const history = useCatalogHistory({ modelId: model.id });
  const changes = useMemo(() => planChanges(history.data ?? []), [history.data]);
  const toAll = useRef(false);
  const support = shown.appSupport;
  const close = () => {
    toAll.current = false;
    plan.requestClose();
  };
  return (
    <Sheet open onOpenChange={(open) => !open && close()}>
      <SheetContent
        className="w-full gap-0 bg-card sm:max-w-[520px]"
        onCloseAutoFocus={(event) => {
          if (!toAll.current) return;
          event.preventDefault();
          allChanges?.current?.focus();
        }}
      >
        <div className="px-6 pt-5 pr-12">
          <SheetTitle className="text-lg">
            {t('Change the plan of {code}', { code: shown.code })}
          </SheetTitle>
          <SheetDescription>
            {appSupportFace(support) === 'out'
              ? t('This model missed {version}. The reason is kept in its history.', {
                  version: support!.version!.name,
                })
              : t('The reason is kept in its history.')}
          </SheetDescription>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-4">
          <div className="flex flex-col items-start gap-2">
            <p className="text-sm font-semibold">{t('Now|app plan')}</p>
            <AppSupportPill support={support} />
          </div>
          <AppPlanFields plan={plan} effect={moveText(support, plan.picked, t)} />
          <AppPlanNotices
            plan={plan}
            newValues={changedValues(plan.conflict?.newest?.[0], shown, t)}
            onApply={() => {
              toAll.current = false;
              plan.applyMine();
            }}
          />
          <EarlierChanges
            changes={changes}
            seeAll={
              allChanges
                ? {
                    onClick: () => {
                      toAll.current = true;
                      plan.requestClose();
                    },
                  }
                : { href: routes.catalogModel(model.id, 'status') }
            }
          />
        </div>
        <div className="flex flex-wrap justify-end gap-3 border-t px-6 py-4">
          <Button variant="outline" disabled={plan.busy} onClick={close}>
            {t('Cancel')}
          </Button>
          <Button
            loading={plan.busy}
            disabled={!plan.canSave}
            onClick={() => {
              // A "See all" that was answered with "Keep editing" is forgotten.
              toAll.current = false;
              plan.submit();
            }}
          >
            {saveText(supportState(support), plan.picked, t)}
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

/** What somebody else saved, when it is not what this panel showed; null while it loads. */
function changedValues(
  newest: Pick<CatalogModelDTO, 'appSupport'> | undefined,
  seen: Pick<CatalogModelDTO, 'appSupport'>,
  t: TFunction,
) {
  if (!newest) return null;
  const text = ({ appSupport }: Pick<CatalogModelDTO, 'appSupport'>) => supportText(appSupport, t);
  const now = text(newest);
  return now === text(seen) ? [] : [{ label: t('App support'), value: now }];
}
