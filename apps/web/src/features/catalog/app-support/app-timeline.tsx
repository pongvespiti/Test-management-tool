'use client';

import type { CatalogAppSupportDTO } from '@tmt/shared';
import { useId } from 'react';
import { Card } from '@/components/ui/card';
import { formatShortDate } from '@/lib/format';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { appSupportWordText } from './app-support-texts';
import { todayBetweenColours } from './app-timeline-bar';
import { AppTimelineBar } from './app-timeline-segments';
import type { AppTimeline as Timeline, TimelineMark } from './app-timeline-model';

/** The version from which on the model is, or is planned to be, supported. */
const NAME_TONES = { planned: 'text-primary', supported: 'text-success' } as const;

/**
 * The versions in order, evenly spaced, over one bar that says with colour, icon and words from
 * which version on the model is supported, and under each version the changes that set it (look 1
 * of the timeline drafts). Rows of the grid: today, name and date, bar, changes. Scrolls inside its
 * card.
 */
export function AppTimeline({
  timeline,
  support,
}: {
  timeline: Timeline;
  support: CatalogAppSupportDTO | null;
}) {
  const { stops, todayAfter, band } = timeline;
  const t = useT();
  const titleId = useId();
  const numbered = stops.some((s) => s.marks.length > 0);
  const intoBar = todayBetweenColours(timeline);
  return (
    <Card className="gap-3 px-6 py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id={titleId} className="text-base font-semibold">
          {t('Timeline by app version')}
        </h2>
        {numbered && (
          <p className="text-[13px] text-muted-foreground">
            {t('The numbers match the table below.')}
          </p>
        )}
      </div>
      {/* Reachable by keyboard, so that a long run can be scrolled. */}
      <div role="region" aria-labelledby={titleId} tabIndex={0} className="overflow-x-auto">
        <div
          className="grid grid-rows-[auto_auto_auto_auto]"
          style={{ gridTemplateColumns: `repeat(${stops.length}, minmax(11.5rem, 1fr))` }}
        >
          <AppTimelineBar timeline={timeline} support={support} />
          <ol className="col-span-full row-span-full grid grid-cols-subgrid grid-rows-subgrid">
            {stops.map(({ version, marks }, i) => (
              <li
                key={version.id}
                data-testid="timeline-stop"
                className="row-span-full grid grid-cols-1 grid-rows-subgrid text-center"
                style={{ gridColumn: i + 1 }}
              >
                <div className="col-start-1 row-start-2 px-2 pt-2 pb-2.5">
                  <p className={cn('font-semibold', band?.from === i && NAME_TONES[band.status])}>
                    {version.name}
                  </p>
                  <p className="text-[13px] text-muted-foreground">
                    {version.releasedOn !== null
                      ? t('Released {date}', { date: formatShortDate(version.releasedOn) })
                      : t('Target {date}', { date: formatShortDate(version.targetOn) })}
                  </p>
                </div>
                <Marks marks={marks} version={version.name} />
                {todayAfter === i && (
                  <Today
                    intoBar={intoBar}
                    // The last one ends at the edge of the card, so the mark stays inside it.
                    className={
                      i === stops.length - 1
                        ? 'items-end justify-self-end'
                        : 'translate-x-1/2 items-center justify-self-end'
                    }
                  />
                )}
                {todayAfter === -1 && i === 0 && (
                  <Today className="items-start justify-self-start" />
                )}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Card>
  );
}

function Marks({ marks, version }: { marks: TimelineMark[]; version: string }) {
  const t = useT();
  if (marks.length === 0) return null;
  return (
    <ul className="col-start-1 row-start-4 flex flex-col items-center gap-1.5 px-2 pt-3">
      {marks.map((mark) => (
        <li key={mark.no} className="flex items-center gap-2 text-[13px]">
          <span
            className={cn(
              'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              mark.newest
                ? 'bg-primary text-primary-foreground'
                : 'bg-secondary text-muted-foreground',
            )}
          >
            {mark.no}
          </span>
          <span className={cn(mark.newest && 'font-semibold')}>
            {appSupportWordText(mark.words, version, t)}{' '}
            <span className="whitespace-nowrap">{formatShortDate(mark.at)}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** A label with a line down to the bar, or into it where two colours meet. */
function Today({ intoBar = false, className }: { intoBar?: boolean; className: string }) {
  const t = useT();
  return (
    <span
      className={cn(
        'pointer-events-none z-10 col-start-1 row-start-1 flex flex-col',
        intoBar ? 'row-span-3 pb-5' : 'row-span-2',
        className,
      )}
    >
      <span className="rounded-md bg-foreground px-2 py-0.5 text-xs font-semibold text-background">
        {t('Today')}
      </span>
      <span aria-hidden className="w-0.5 flex-1 bg-foreground" />
    </span>
  );
}
