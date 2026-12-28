'use client';

import type { ServerComparedCell } from '@tmt/shared';
import { CircleCheck, CircleDashed, PowerOff, type LucideIcon } from 'lucide-react';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { SERVER_PART_ICONS } from '../server/server-pill';
import { notRecordedText, serverRestTexts, serverStateText } from '../server/server-texts';

/** The value in words, and under it what these leave out. */
function cellTexts({ value, summary }: ServerComparedCell, t: TFunction): [string, string[]] {
  const { state } = summary;
  if (value !== 'not_recorded' || state.kind === 'not_recorded')
    return [serverStateText(summary, t), serverRestTexts(summary, t)];
  // Here a value that is missing for any class or market counts, whatever the others are.
  return [
    notRecordedText(t),
    state.kind === 'no_classes'
      ? [t('No classes yet')]
      : [
          t('On: {value}|server', { value: serverStateText(summary, t) }),
          ...serverRestTexts(summary, t),
        ],
  ];
}

const ICONS = {
  on: CircleCheck,
  off: PowerOff,
  not_recorded: CircleDashed,
  ...SERVER_PART_ICONS,
} satisfies Record<string, LucideIcon>;

function faceOf({ value, summary: { state } }: ServerComparedCell): keyof typeof ICONS {
  if (value !== 'part') return value;
  return state.kind === 'some_markets' ? 'some_markets' : 'some_classes';
}

/** One feature of one unit or model at the version of the group. */
export function CompareServerValue({ cell }: { cell: ServerComparedCell }) {
  const t = useT();
  const [main, details] = cellTexts(cell, t);
  const Icon = ICONS[faceOf(cell)];
  const says = cell.value === 'on' || cell.value === 'part';
  return (
    <div className="flex gap-2 whitespace-normal">
      <Icon
        aria-hidden
        className={cn('mt-0.5 size-4 flex-none', !says && 'text-muted-foreground')}
      />
      <div>
        <p className={cn('font-medium', !says && 'text-muted-foreground')}>{main}</p>
        {details.map((text) => (
          <p key={text} className="text-[13px] text-muted-foreground">
            {text}
          </p>
        ))}
      </div>
    </div>
  );
}
