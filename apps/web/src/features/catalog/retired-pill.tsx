'use client';

import { Archive } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { CATALOG_RETIRED_TONE } from '@/lib/status';

/** Marks a retired model, class or size (housekeeping; not the same as Discontinued). */
export function RetiredPill() {
  const t = useT();
  return (
    <StatusPill
      tone={CATALOG_RETIRED_TONE}
      leftSection={<Archive aria-hidden className="size-3" />}
    >
      {t('Retired')}
    </StatusPill>
  );
}
