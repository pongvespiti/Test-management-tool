'use client';

import type { RunUnitState } from '@tmt/shared';
import {
  CircleCheck,
  CircleDashed,
  CircleQuestionMark,
  CircleX,
  Clock,
  Link2,
  PencilLine,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { RUN_UNIT_STATE_TONES } from '@/lib/status';

/** Word and icon of each state; the words are translated where they are drawn. */
export const UNIT_STATES: Record<RunUnitState, { label: string; Icon: LucideIcon }> = {
  not_recorded: { label: 'Not recorded|catalog', Icon: CircleDashed },
  unconfirmed: { label: 'Unit not confirmed', Icon: CircleQuestionMark },
  waiting: { label: 'Waiting for approval', Icon: Clock },
  rejected: { label: 'Reading rejected', Icon: CircleX },
  withdrawn: { label: 'Request withdrawn', Icon: Undo2 },
  corrected_later: { label: 'ID corrected later', Icon: PencilLine },
  approved_other: { label: 'Approved, other IDs', Icon: CircleCheck },
  approved: { label: 'Approved', Icon: CircleCheck },
  known: { label: 'Known set', Icon: Link2 },
};

/** State of the unit of a run (picture 10b): colour, icon and word. */
export function UnitPill({ state }: { state: RunUnitState }) {
  const t = useT();
  const { label, Icon } = UNIT_STATES[state];
  return (
    <StatusPill
      tone={RUN_UNIT_STATE_TONES[state]}
      leftSection={<Icon aria-hidden className="size-3" />}
    >
      {t(label)}
    </StatusPill>
  );
}

/** The class has no set that the IDs could be. */
export function NoIdsPill() {
  const t = useT();
  return (
    <StatusPill
      tone={RUN_UNIT_STATE_TONES.not_recorded}
      leftSection={<CircleDashed aria-hidden className="size-3" />}
    >
      {t('No IDs for this class')}
    </StatusPill>
  );
}
