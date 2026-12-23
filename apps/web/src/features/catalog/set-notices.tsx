'use client';

import type { CatalogSetLabelDetails } from '@tmt/shared';
import { Tag } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useT } from '@/lib/i18n';
import { CATALOG_SET_LABELS } from '@/lib/labels';
import { NOTICE_FOCUS } from './focus-notice';

/**
 * Answer to "these IDs have another label": says which label they have and who uses them. The
 * dialog has taken the label over; nothing is saved until the person presses the button again.
 */
export function LabelNotice({ details }: { details: Partial<CatalogSetLabelDetails> }) {
  const t = useT();
  const { label, classCodes = [], classCount = classCodes.length } = details;
  if (!label) return null;
  const word = CATALOG_SET_LABELS[label];
  const more = classCount - classCodes.length;
  const codes = classCodes.join(', ');
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <Tag />
      <AlertTitle>{t('These four IDs have the label {label}', { label: word })}</AlertTitle>
      <AlertDescription>
        {codes && (
          <p>
            {more > 0
              ? t('Used by {codes} and {n} more.', { codes, n: more })
              : t('Used by {codes}.', { codes })}
          </p>
        )}
        <p>
          {t(
            'The same four IDs always have one label, so {label} is used here now. Nothing is saved yet. Press the button again if this is right.',
            { label: word },
          )}
        </p>
        <p>
          {label === 'develop'
            ? t('To make it Final, use Change to Final in the menu of a class that uses the set.')
            : t(
                'To make it Develop, use Back to Develop in the menu of a class that uses the set.',
              )}
        </p>
      </AlertDescription>
    </Alert>
  );
}
