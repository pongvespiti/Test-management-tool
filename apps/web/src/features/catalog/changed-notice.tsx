'use client';

import type { CatalogChangedDetails } from '@tmt/shared';
import { UserRoundPen } from 'lucide-react';
import { useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { formatDateTime } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { NOTICE_FOCUS } from './focus-notice';

/**
 * Answer to a 409: who saved first and when. The form around it keeps what the person typed;
 * "Show the new value" lists what the other person saved, "Apply mine again" saves the person's
 * own changes on top of it. Without `onApply` the form itself goes on from the new record.
 */
export function ChangedNotice({
  details,
  newValues,
  busy,
  onApply,
}: {
  details: Partial<CatalogChangedDetails>;
  /** The values that are different now; `null` while the newest record loads. */
  newValues: readonly { label: string; value: string }[] | null;
  busy?: boolean;
  onApply?: () => void;
}) {
  const t = useT();
  const [shown, setShown] = useState(false);
  const { changedBy, changedAt } = details;
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <UserRoundPen />
      <AlertTitle>{t('Somebody else changed this record')}</AlertTitle>
      <AlertDescription className="gap-2">
        <p>
          {changedBy && changedAt
            ? t(
                '{name} saved a change on {date}. Your values are still here and are not saved yet.',
                { name: changedBy.displayName, date: formatDateTime(changedAt) },
              )
            : t('Somebody saved a change. Your values are still here and are not saved yet.')}
        </p>
        {shown &&
          newValues &&
          (newValues.length === 0 ? (
            <p>{t('No value of this form changed.')}</p>
          ) : (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-foreground">
              {newValues.map(({ label, value }) => (
                <div key={label} className="contents">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
          ))}
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            size="sm"
            variant="outline"
            disabled={newValues === null}
            aria-expanded={shown}
            onClick={() => setShown((v) => !v)}
          >
            {t('Show the new value')}
          </Button>
          {onApply && (
            <Button
              type="button"
              size="sm"
              loading={busy}
              disabled={newValues === null}
              onClick={onApply}
            >
              {t('Apply mine again')}
            </Button>
          )}
        </div>
      </AlertDescription>
    </Alert>
  );
}
