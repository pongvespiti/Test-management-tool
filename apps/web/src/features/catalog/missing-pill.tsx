'use client';

import type { CatalogMissingSinceDTO } from '@tmt/shared';
import { FileQuestion } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { formatDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { CATALOG_ATTENTION_TONE } from '@/lib/status';

/** Flags a model that the last imported file did not have; it stays until a file has it again. */
export function MissingPill({ since }: { since: CatalogMissingSinceDTO }) {
  const t = useT();
  return (
    <StatusPill
      tone={CATALOG_ATTENTION_TONE}
      title={t('Missing since {file}, {date}', {
        file: since.fileName,
        date: formatDate(since.importedAt),
      })}
      leftSection={<FileQuestion aria-hidden className="size-3" />}
    >
      {t('Not in the last file')}
    </StatusPill>
  );
}
