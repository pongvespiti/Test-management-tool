'use client';

import { Clock } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { CATALOG_ATTENTION_TONE } from '@/lib/status';

/** How many requests for the classes of a model wait for a decision. */
export function WaitingPill({ count }: { count: number }) {
  const t = useT();
  return (
    <StatusPill
      tone={CATALOG_ATTENTION_TONE}
      leftSection={<Clock aria-hidden className="size-3" />}
    >
      {t('Waiting for approval')} {count}
    </StatusPill>
  );
}
