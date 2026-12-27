'use client';

import { appSupportChange, appSupportFace, type CatalogModelDTO } from '@tmt/shared';
import { useId, useMemo, useRef, useState, type RefObject } from 'react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { Textarea } from '@/components/ui/textarea';
import { useT, type TFunction } from '@/lib/i18n';
import { routes } from '@/lib/routes';
import { useCatalogHistory } from '@/services/catalog';
import { useCanEditCatalog } from '../use-catalog-rights';
import { ChangedNotice } from '../changed-notice';
import { NOTICE_FOCUS } from '../focus-notice';
import { choiceText, moveText, saveText, supportState } from './app-plan-choice';
import { planChanges } from './app-plan-changes';
import { AppSupportPill } from './app-support-pill';
import { appSupportText } from './app-support-texts';
import { AppVersionsDialog } from './app-versions-dialog';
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
  const planId = useId();
  const reasonId = useId();
  const plan = useAppPlan({ opened: [model], onClose });
  const shown = plan.models[0]!;
  const history = useCatalogHistory({ modelId: model.id });
  const changes = useMemo(() => planChanges(history.data ?? []), [history.data]);
  const toAll = useRef(false);
  const planField = useRef<HTMLButtonElement>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const canEdit = useCanEditCatalog();
  const support = shown.appSupport;
  const moved = moveText(support, plan.picked, t);
  // The version the model has already is no version to change to.
  const offersVersion = plan.choices.some(
    (c) => c.version && appSupportChange(supportState(support), c.state).kind !== 'unchanged',
  );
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
          <div className="flex flex-col gap-2">
            <Label htmlFor={planId} className="gap-1">
              {t('New plan')}
              <Star />
            </Label>
            <Select value={plan.choice} onValueChange={plan.setChoice} disabled={!plan.ready}>
              <SelectTrigger ref={planField} id={planId} className="w-full" aria-required>
                <SelectValue placeholder={t('Choose…|app plan')} />
              </SelectTrigger>
              <SelectContent>
                {plan.choices.map((choice) => (
                  <SelectItem key={choice.value} value={choice.value}>
                    {choiceText(choice, t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {moved && <p className="text-[13px] text-muted-foreground">{moved}</p>}
            {plan.ready && !offersVersion && (
              <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
                {support?.version
                  ? t('There is no other app version to choose yet.')
                  : t('There is no app version to choose yet.')}
                {canEdit && (
                  <Button size="sm" variant="outline" onClick={() => setVersionsOpen(true)}>
                    {t('App versions')}
                  </Button>
                )}
              </div>
            )}
            <ErrorAlert error={plan.loadError} onRetry={plan.reload} />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor={reasonId} className="gap-1">
              {t('Reason')}
              {plan.needsReason && <Star />}
            </Label>
            <Textarea
              id={reasonId}
              rows={3}
              value={plan.reason}
              required={plan.needsReason}
              maxLength={plan.maxReason}
              disabled={plan.maxReason === undefined}
              onChange={(e) => plan.setReason(e.target.value)}
            />
          </div>
          {plan.conflict && (
            <ChangedNotice
              details={plan.conflict}
              newValues={changedValues(plan.conflict.newest?.[0], shown, t)}
              busy={plan.busy}
              onApply={() => {
                toAll.current = false;
                plan.applyMine();
              }}
            />
          )}
          {plan.refusal && (
            <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
              <AlertDescription>{plan.refusal}</AlertDescription>
            </Alert>
          )}
          <ErrorAlert
            title={t('Could not save the app support')}
            error={plan.failure}
            onRetry={plan.reloadNewest}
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
        {versionsOpen && (
          <AppVersionsDialog
            focusAfter={planField}
            onClose={() => {
              setVersionsOpen(false);
              plan.reloadVersions();
            }}
          />
        )}
      </SheetContent>
    </Sheet>
  );
}

/** Marks a field that must be filled. */
function Star() {
  return (
    <span aria-hidden className="text-destructive">
      *
    </span>
  );
}

/** What somebody else saved, when it is not what this panel showed; null while it loads. */
function changedValues(
  newest: Pick<CatalogModelDTO, 'appSupport'> | undefined,
  seen: Pick<CatalogModelDTO, 'appSupport'>,
  t: TFunction,
) {
  if (!newest) return null;
  const text = ({ appSupport }: Pick<CatalogModelDTO, 'appSupport'>) =>
    appSupportText(appSupportFace(appSupport), appSupport?.version?.name ?? '', t);
  const now = text(newest);
  return now === text(seen) ? [] : [{ label: t('App support'), value: now }];
}
