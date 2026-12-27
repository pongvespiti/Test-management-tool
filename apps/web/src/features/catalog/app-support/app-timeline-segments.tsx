'use client';

import { appSupportFace, type CatalogAppSupportDTO } from '@tmt/shared';
import { CalendarDays, Check } from 'lucide-react';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { appSupportText } from './app-support-texts';
import { barSegments, type TimelineSegment } from './app-timeline-bar';
import type { AppTimeline } from './app-timeline-model';

const LOOKS = {
  none: { tone: 'bg-secondary text-muted-foreground', Icon: null },
  planned: { tone: 'bg-primary font-semibold text-primary-foreground', Icon: CalendarDays },
  supported: { tone: 'bg-success font-semibold text-white', Icon: Check },
} as const;

function segmentText(
  { look }: TimelineSegment,
  { band }: AppTimeline,
  support: CatalogAppSupportDTO | null,
  t: TFunction,
): string {
  // No version starts a colour: the bar says what the model says.
  if (!band) return appSupportText(appSupportFace(support), support?.version?.name ?? '', t);
  const { version } = band;
  if (look === 'planned') return t('Plan: supported from {version}', { version });
  if (look === 'supported') return t('Supported from {version}', { version });
  return band.status === 'planned'
    ? t('Not supported in the app yet')
    : t('Not supported before {version}', { version });
}

/** One bar over all versions; every colour has its words and, when supported or planned, an icon. */
export function AppTimelineBar({
  timeline,
  support,
}: {
  timeline: AppTimeline;
  support: CatalogAppSupportDTO | null;
}) {
  const t = useT();
  return barSegments(timeline).map((segment, i, all) => {
    const { from, span, look } = segment;
    const { tone, Icon } = LOOKS[look];
    return (
      <p
        key={look}
        data-testid="timeline-segment"
        className={cn(
          'row-start-3 flex min-h-10 items-center justify-center px-3 py-1.5 text-sm',
          i === 0 ? 'rounded-l-lg' : 'ml-0.5 rounded-l-sm',
          i === all.length - 1 ? 'rounded-r-lg' : 'mr-0.5 rounded-r-sm',
          tone,
        )}
        style={{ gridColumn: `${from + 1} / span ${span}` }}
      >
        {/* Stays in sight while a long run is scrolled. */}
        <span className="sticky inset-x-3 inline-flex items-center gap-2 text-center text-balance">
          {Icon && <Icon aria-hidden className="size-4 shrink-0" />}
          {segmentText(segment, timeline, support, t)}
        </span>
      </p>
    );
  });
}
