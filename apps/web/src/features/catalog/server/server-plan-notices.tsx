'use client';

import { UserRoundPen } from 'lucide-react';
import { ErrorAlert } from '@/components/common/error-alert';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import { NOTICE_FOCUS } from '../focus-notice';
import { Notice, StaleValues } from './edit-notices';
import type { ServerPlan, ServerPlanModel } from './use-server-plan';

const codesOf = (models: readonly ServerPlanModel[]) => models.map((m) => m.code).join(', ');

/** Which ticked models are left out, who was faster, what went away, and errors. */
export function ServerPlanNotices({ plan }: { plan: ServerPlan }) {
  const t = useT();
  const { conflict, gone, withoutClasses, tooMany } = plan;
  const lines = [
    // A refused save names those that went away since.
    ...(gone.length > 0 && plan.notices.length === 0
      ? [t('Left out, because retired or deleted meanwhile: {codes}.', { codes: codesOf(gone) })]
      : []),
    ...(withoutClasses.length > 0
      ? [
          t('Left out, because they have no classes: {codes}.', {
            codes: codesOf(withoutClasses),
          }),
        ]
      : []),
    ...(tooMany
      ? [
          t('At most {max} classes can be saved at once. The ticked models have {n}.', {
            max: tooMany.max,
            n: tooMany.count,
          }),
        ]
      : []),
    ...(plan.models.length === 0 ? [t('None of the ticked models can be changed.')] : []),
  ];
  return (
    <>
      {conflict && (
        <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
          <UserRoundPen />
          <AlertTitle className="line-clamp-none">
            {t('Nothing was saved. Somebody else changed some of these values.')}
          </AlertTitle>
          <AlertDescription className="gap-2 text-foreground">
            <StaleValues stale={conflict.stale} />
            <p>{t('Your choice is still here. Apply it to see what it changes now.')}</p>
            <Button
              size="sm"
              loading={conflict.newest === null && plan.busy}
              disabled={conflict.newest === null}
              onClick={plan.applyMine}
            >
              {t('Apply mine again')}
            </Button>
          </AlertDescription>
        </Alert>
      )}
      {plan.notices.length > 0 && <Lines key={plan.notices.join()} lines={plan.notices} />}
      {lines.length > 0 && <Lines lines={lines} />}
      <ErrorAlert
        title={t('Could not save the server features')}
        error={plan.failure}
        onRetry={plan.reloadNewest}
      />
    </>
  );
}

function Lines({ lines }: { lines: readonly string[] }) {
  return (
    <Notice>
      {lines.map((text) => (
        <p key={text}>{text}</p>
      ))}
    </Notice>
  );
}
