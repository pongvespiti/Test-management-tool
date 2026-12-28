'use client';

import {
  isServerStartLive,
  type ServerCell,
  type ServerContext,
  type ServerSummary,
  type ServerTone,
} from '@tmt/shared';
import {
  CalendarClock,
  CircleCheck,
  CircleDashed,
  CircleDotDashed,
  MapPin,
  PowerOff,
  Server,
  type LucideIcon,
} from 'lucide-react';
import { StatusPill } from '@/components/common/status-pill';
import { useT } from '@/lib/i18n';
import { SERVER_TONES } from '@/lib/status';
import { notReleasedText, serverCellText, serverSummaryText } from './server-texts';

/** On for a part of the classes, or of the markets. */
export const SERVER_PART_ICONS = { some_classes: CircleDotDashed, some_markets: MapPin };

interface Face {
  tone: ServerTone | 'off';
  Icon: LucideIcon;
}

function summaryFace({ state, tone }: ServerSummary): Face {
  switch (state.kind) {
    case 'on':
      return { tone, Icon: tone === 'live' ? CircleCheck : CalendarClock };
    case 'some_classes':
    case 'some_markets':
      return { tone, Icon: SERVER_PART_ICONS[state.kind] };
    case 'off':
      return { tone: 'off', Icon: PowerOff };
    case 'not_recorded':
    case 'no_classes':
      return { tone: 'none', Icon: CircleDashed };
  }
}

function Pill({
  tone,
  Icon,
  text,
  hidden,
}: Face & {
  text: string;
  /** Read out, not shown. */
  hidden: string;
}) {
  return (
    <StatusPill
      tone={SERVER_TONES[tone]}
      leftSection={
        <>
          <span className="-ml-2 flex items-center self-stretch rounded-l-full bg-current/10 pr-1.5 pl-2">
            <Server aria-hidden className="size-3" />
          </span>
          <Icon aria-hidden className="size-3" />
        </>
      }
    >
      <span>
        {text}
        {hidden && <span className="sr-only">. {hidden}</span>}
      </span>
    </StatusPill>
  );
}

/** One feature over the whole model: the server, then the state in icon and words. */
export function ServerSummaryPill({ summary }: { summary: ServerSummary }) {
  const t = useT();
  return (
    <Pill
      {...summaryFace(summary)}
      text={serverSummaryText(summary, t)}
      hidden={notReleasedText(summary.notLive, t)}
    />
  );
}

/** One feature for one class, drawn the same way. */
export function ServerCellPill({ cell, context }: { cell: ServerCell; context: ServerContext }) {
  const t = useT();
  const { state, version } = cell;
  const start = context.at.kind === 'version' && state === 'on' ? context.at.version : version;
  const waits = start !== null && !isServerStartLive(start, context.released);
  const face: Face =
    state === 'on'
      ? { tone: waits ? 'planned' : 'live', Icon: waits ? CalendarClock : CircleCheck }
      : state === 'not_recorded'
        ? { tone: 'none', Icon: CircleDashed }
        : { tone: 'off', Icon: PowerOff };
  return (
    <Pill
      {...face}
      text={serverCellText(cell, context, t)}
      hidden={waits ? notReleasedText([start], t) : ''}
    />
  );
}
