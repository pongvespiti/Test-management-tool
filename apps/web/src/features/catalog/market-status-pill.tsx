'use client';

import type { CatalogMarketStatus } from '@tmt/shared';
import { Ban, ShoppingBag, Sparkles, type LucideIcon } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { CATALOG_MARKET_STATUS_LABELS } from '@/lib/labels';
import { CATALOG_MARKET_STATUS_TONES } from '@/lib/status';

const ICONS: Record<CatalogMarketStatus, LucideIcon> = {
  new: Sparkles,
  current: ShoppingBag,
  discontinued: Ban,
};

/** Market status of a model or class: colour, icon and word. */
export function MarketStatusPill({ status }: { status: CatalogMarketStatus }) {
  useT(); // drawn again when the language changes
  const Icon = ICONS[status];
  return (
    <StatusPill
      tone={CATALOG_MARKET_STATUS_TONES[status]}
      leftSection={<Icon aria-hidden className="size-3" />}
    >
      {CATALOG_MARKET_STATUS_LABELS[status]}
    </StatusPill>
  );
}
