'use client';

import type { ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';
import type { BulkSpec } from './use-bulk-spec';

/** The scrolling middle of the panel. */
export function BulkBody({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 py-4">{children}</div>
  );
}

/** What the state is, and the buttons of the step. */
export function BulkFooter({ status, children }: { status: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-3 border-t px-6 py-4">
      <p role="status" className="mr-auto text-sm">
        {status}
      </p>
      {children}
    </div>
  );
}

/** Why a save of this size cannot be made. */
export function LimitNotice({ bulk }: { bulk: BulkSpec }) {
  const t = useT();
  if (!bulk.overLimit) return null;
  return (
    <Alert variant="warning">
      <AlertDescription>
        {t(
          'One save takes at most {max} values, and this one has {count}, the ones that are the same already included. Choose fewer models or functions.',
          {
            max: bulk.limit.toLocaleString('en-US'),
            count: bulk.sending.toLocaleString('en-US'),
          },
        )}
      </AlertDescription>
    </Alert>
  );
}

/** Models of the panel that were retired or deleted meanwhile, and the way to go on without them. */
export function GoneNotice({ bulk }: { bulk: BulkSpec }) {
  const t = useT();
  const { gone, snapshot } = bulk;
  if (gone.length === 0) return null;
  return (
    <Alert variant="warning" className="shrink-0">
      <AlertDescription>
        {t('No longer in use, so nothing can be saved for them: {codes}.', {
          codes: gone.map((m) => m.code).join(', '),
        })}
        {/* With none left there is nothing to go on with. */}
        {gone.length < snapshot.models.length && (
          <Button variant="outline" size="sm" onClick={bulk.leaveOutGone}>
            {t('Leave out of this save')}
          </Button>
        )}
      </AlertDescription>
    </Alert>
  );
}
