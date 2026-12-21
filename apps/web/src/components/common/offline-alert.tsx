'use client';

import { WifiOff } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useT } from '@/lib/i18n';

/**
 * True while a list query waits for the network (React Query pauses it when the browser is
 * offline) and the rows on screen are not an answer to the current search or filters: either no
 * rows were ever loaded, or they are the previous ones kept as placeholder data.
 */
export function isWaitingForNetwork(query: {
  fetchStatus: string;
  isPending: boolean;
  isPlaceholderData: boolean;
}): boolean {
  return query.fetchStatus === 'paused' && (query.isPending || query.isPlaceholderData);
}

/**
 * Inline notice that stands in for a list whose request is waiting for the network, so the old
 * rows are not mistaken for the result of the new search. The query continues by itself when the
 * connection returns; "Try again" asks for it now.
 */
export function OfflineAlert({ onRetry }: { onRetry: () => void }) {
  const t = useT();
  return (
    <Alert variant="destructive">
      <WifiOff />
      <AlertTitle>{t('No connection')}</AlertTitle>
      <AlertDescription>
        <span>
          {t(
            'The list could not be refreshed, so the earlier rows are hidden. It loads again when the connection is back.',
          )}
        </span>
        <Button size="sm" variant="outline" className="mt-1" onClick={onRetry}>
          {t('Try again')}
        </Button>
      </AlertDescription>
    </Alert>
  );
}
