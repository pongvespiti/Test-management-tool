import type { CatalogChangeDecision } from '@tmt/shared';
import { CircleCheck, RotateCcw, type LucideIcon } from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { CATALOG_CHANGE_DECISION_LABELS } from '@/lib/labels';
import { CATALOG_CHANGE_DECISION_TONES } from '@/lib/status';

export const DECISION_ICONS: Record<CatalogChangeDecision, LucideIcon> = {
  test_again: RotateCcw,
  no_new_test: CircleCheck,
};

/** Test again or No new test: colour, icon and word. */
export function DecisionPill({ decision }: { decision: CatalogChangeDecision }) {
  const Icon = DECISION_ICONS[decision];
  return (
    <StatusPill
      tone={CATALOG_CHANGE_DECISION_TONES[decision]}
      leftSection={<Icon aria-hidden className="size-3" />}
    >
      {CATALOG_CHANGE_DECISION_LABELS[decision]}
    </StatusPill>
  );
}
