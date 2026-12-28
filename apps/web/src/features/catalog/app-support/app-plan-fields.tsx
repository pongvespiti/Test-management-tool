'use client';

import { appSupportChange } from '@tmt/shared';
import { useId, useRef, useState } from 'react';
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
import { Textarea } from '@/components/ui/textarea';
import { useT } from '@/lib/i18n';
import { ChangedNotice } from '../changed-notice';
import { NOTICE_FOCUS } from '../focus-notice';
import { useCanEditCatalog } from '../use-catalog-rights';
import { choiceText, supportState } from './app-plan-choice';
import { AppVersionsDialog } from './app-versions-dialog';
import type { useAppPlan } from './use-app-plan';

type AppPlan = ReturnType<typeof useAppPlan>;

/** New plan and Reason of the change panel, for one model or several. */
export function AppPlanFields({
  plan,
  effect,
  reasonWhy,
}: {
  plan: AppPlan;
  /** One line below New plan: what the choice means. */
  effect?: string | null;
  /** One line below Reason: why it must be filled in. */
  reasonWhy?: string | null;
}) {
  const t = useT();
  const planId = useId();
  const reasonId = useId();
  const whyId = useId();
  const planField = useRef<HTMLButtonElement>(null);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const canEdit = useCanEditCatalog();
  // The version a model has already is no version to change to.
  const offersVersion = plan.choices.some(
    ({ version, state }) =>
      version &&
      plan.models.some(
        (m) => appSupportChange(supportState(m.appSupport), state).kind !== 'unchanged',
      ),
  );
  return (
    <>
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
        {effect && <p className="text-[13px] text-muted-foreground">{effect}</p>}
        {plan.ready && !offersVersion && (
          <div className="flex flex-wrap items-center gap-2 text-[13px] text-muted-foreground">
            {plan.models.some((m) => m.appSupport?.version)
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
          aria-describedby={reasonWhy ? whyId : undefined}
          onChange={(e) => plan.setReason(e.target.value)}
        />
        {reasonWhy && (
          <p id={whyId} className="text-[13px] text-muted-foreground">
            {reasonWhy}
          </p>
        )}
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
    </>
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

/** Why the last save was refused: somebody was first, the choice does not fit, or an error. */
export function AppPlanNotices({
  plan,
  newValues,
  onApply = plan.applyMine,
}: {
  plan: AppPlan;
  /** What is there now; null while it loads. */
  newValues: { label: string; value: string }[] | null;
  onApply?: () => void;
}) {
  const t = useT();
  return (
    <>
      {plan.conflict && (
        <ChangedNotice
          details={plan.conflict}
          newValues={newValues}
          busy={plan.busy}
          onApply={onApply}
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
    </>
  );
}
