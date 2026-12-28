'use client';

import type { ServerShortText, ServerSummary, ServerTone } from '@tmt/shared';
import {
  CalendarClock,
  CircleDotDashed,
  MapPin,
  Power,
  PowerOff,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { useT } from '@/lib/i18n';
import { SERVER_TONES } from '@/lib/status';
import { cn } from '@/lib/utils';
import { serverShortLabel } from './server-texts';

type Face = 'live' | 'planned' | 'classes' | 'markets' | 'off' | 'nothing';

const ICONS: Record<Face, LucideIcon | null> = {
  live: Power,
  planned: CalendarClock,
  classes: CircleDotDashed,
  markets: MapPin,
  off: PowerOff,
  nothing: null,
};

function faceOf(kind: ServerShortText['kind'], tone: ServerTone): Face {
  switch (kind) {
    case 'classes':
      return 'classes';
    case 'markets':
    case 'market_count':
    case 'some_markets':
      return 'markets';
    case 'off':
    case 'off_until':
      return 'off';
    case 'not_recorded':
    case 'no_classes':
      return 'nothing';
    default:
      return tone === 'live' ? 'live' : 'planned';
  }
}

/** The short value of a matrix cell and of its key: icon and text, never colour alone. */
export function ServerChip({
  short,
  tone,
}: {
  short: ServerShortText;
  /** `cellTone` of the rules. */
  tone: ServerSummary['cellTone'];
}) {
  const t = useT();
  const face = faceOf(short.kind, tone);
  const Icon = ICONS[face];
  const nothing = face === 'nothing';
  const { fg, bg, border, dashed } = SERVER_TONES[tone === 'none' && !nothing ? 'off' : tone];
  const style: CSSProperties = {
    color: fg,
    background: bg,
    borderColor: border ?? 'transparent',
    borderStyle: dashed ? 'dashed' : 'solid',
  };
  return (
    <span
      style={style}
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-md border px-1.5 text-xs whitespace-nowrap',
        nothing ? 'font-normal' : 'font-semibold',
      )}
    >
      {Icon && <Icon aria-hidden className="size-3.5 flex-none" />}
      {serverShortLabel(short, t)}
    </span>
  );
}
