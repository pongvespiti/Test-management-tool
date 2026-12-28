'use client';

import { useSyncExternalStore } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useT } from '@/lib/i18n';
import { countWaitingForSignIn } from './unsent-storage';

const never = () => () => undefined;

/** On the sign-in page: results of this computer that wait for their person to sign in again. */
export function WaitingResultsNote() {
  const t = useT();
  const count = useSyncExternalStore(never, countWaitingForSignIn, () => 0);
  if (count === 0) return null;
  return (
    <Alert variant="info" role="status">
      <AlertDescription>
        {t(
          'Results typed on this computer are not saved yet ({count}). They are saved when the person who typed them signs in again.',
          { count },
        )}
      </AlertDescription>
    </Alert>
  );
}
