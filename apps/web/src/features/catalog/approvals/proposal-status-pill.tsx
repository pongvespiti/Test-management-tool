'use client';

import type { CatalogProposalStatus } from '@tmt/shared';
import { CircleCheck, CircleX, Clock, Undo2, type LucideIcon } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { CATALOG_PROPOSAL_STATUS_LABELS } from '@/lib/labels';
import { CATALOG_PROPOSAL_STATUS_TONES } from '@/lib/status';

const ICONS: Record<CatalogProposalStatus, LucideIcon> = {
  waiting: Clock,
  approved: CircleCheck,
  rejected: CircleX,
  withdrawn: Undo2,
};

/** State of a request: colour, icon and word. */
export function ProposalStatusPill({ status }: { status: CatalogProposalStatus }) {
  useT(); // drawn again when the language changes
  const Icon = ICONS[status];
  return (
    <StatusPill
      tone={CATALOG_PROPOSAL_STATUS_TONES[status]}
      leftSection={<Icon aria-hidden className="size-3" />}
    >
      {CATALOG_PROPOSAL_STATUS_LABELS[status]}
    </StatusPill>
  );
}
