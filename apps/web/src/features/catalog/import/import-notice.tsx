'use client';

import { RefreshCw } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { formatDateTime, pluralize } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { NOTICE_FOCUS } from '../focus-notice';
import type { ImportNotice } from './use-catalog-import';

export const NOTICE_TITLES: Record<ImportNotice['kind'], string> = {
  file: 'Your earlier choices were compared with this file',
  changed: 'The catalog changed meanwhile. Nothing was imported.',
  refused: 'Some choices are not possible any more. Nothing was imported.',
};

function resultText(dropped: number | null, t: TFunction): string {
  if (dropped === null) return t('The file is being checked again.');
  if (dropped === 0) return t('The file was checked again. All your choices still fit.');
  return t(
    dropped === 1
      ? 'The file was checked again. {choices} no longer fits and is open again. The others are kept.'
      : 'The file was checked again. {choices} no longer fit and are open again. The others are kept.',
    { choices: pluralize(dropped, 'choice') },
  );
}

/** Why the person has to look again: a refused Confirm, or kept answers that met another file. */
export function ImportNoticeAlert({ notice }: { notice: ImportNotice }) {
  const t = useT();
  const { changedBy, changedAt } = notice.changedBy ?? {};
  return (
    <Alert variant="warning" {...NOTICE_FOCUS} className="outline-none">
      <RefreshCw />
      <AlertTitle>{t(NOTICE_TITLES[notice.kind])}</AlertTitle>
      <AlertDescription>
        {changedBy && changedAt && (
          <p>
            {t('{name} saved a change on {date}.', {
              name: changedBy.displayName,
              date: formatDateTime(changedAt),
            })}
          </p>
        )}
        <p role="status">{resultText(notice.dropped, t)}</p>
      </AlertDescription>
    </Alert>
  );
}
