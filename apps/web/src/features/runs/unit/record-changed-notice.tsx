'use client';

import { TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { NOTICE_FOCUS } from '@/features/catalog/focus-notice';
import { useT } from '@/lib/i18n';

/** The API asked something the page did not know of; the questions stand in the form by now. */
export function RecordChangedNotice() {
  const t = useT();
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <TriangleAlert />
      <AlertTitle>{t('The record of this class changed meanwhile')}</AlertTitle>
      <AlertDescription>
        {t('Nothing was saved. Look at the unit again, answer what is asked and save again.')}
      </AlertDescription>
    </Alert>
  );
}
