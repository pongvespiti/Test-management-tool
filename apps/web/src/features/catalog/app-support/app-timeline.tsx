'use client';

import { appSupportFace, type CatalogAppSupportDTO } from '@tmt/shared';
import { useId } from 'react';
import { Card } from '@/components/ui/card';
import { formatShortDate } from '@/lib/format';
import { useT, type TFunction } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { appSupportText, appSupportWordText } from './app-support-texts';
import type { AppTimeline as Timeline, TimelineMark } from './app-timeline-model';

const LINE = 'absolute top-1/2 w-1/2 -translate-y-1/2';
const PLAIN = 'border-t-2 border-dashed border-muted-foreground/40';
const BANDS = {
  planned: { line: 'h-2 border-y border-primary/40 bg-primary/10', dot: 'bg-primary' },
  supported: { line: 'h-2 border-y border-success/40 bg-success/10', dot: 'bg-success' },
} as const;

/** What stands at the start of the line: before a plan, or instead of a band. */
function startText(support: CatalogAppSupportDTO | null, t: TFunction): string | null {
  if (support?.status === 'planned') return t('Not supported in the app yet');
  return support?.status === 'supported' ? null : appSupportText(appSupportFace(support), '', t);
}

/**
 * The versions in order, evenly spaced, with the plan as a band and under each version the changes
 * that set it (picture 5). Scrolls inside its card.
 */
export function AppTimeline({
  timeline: { stops, todayAfter, band },
  support,
}: {
  timeline: Timeline;
  support: CatalogAppSupportDTO | null;
}) {
  const t = useT();
  const start = startText(support, t);
  const titleId = useId();
  const numbered = stops.some((s) => s.marks.length > 0);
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
        <ol className="flex pt-6">
          {stops.map(({ version, marks }, i) => {
            const banded = (from: number) => band !== null && i >= from;
            const lineOf = (on: boolean) => (on && band ? BANDS[band.status].line : PLAIN);
            const released = version.releasedOn !== null;
            return (
              <li
                key={version.id}
                data-testid="timeline-stop"
                className="relative flex min-w-44 flex-1 basis-0 flex-col items-center gap-1 text-center"
              >
                <p className="text-sm font-semibold">{version.name}</p>
                <p className="text-[13px] text-muted-foreground">
                  {released
                    ? t('Released {date}', { date: formatShortDate(version.releasedOn) })
                    : t('Target {date}', { date: formatShortDate(version.targetOn) })}
                </p>
                <div aria-hidden className="relative h-5 w-full">
                  <span className={cn(LINE, 'left-0', lineOf(banded((band?.from ?? 0) + 1)))} />
                  <span className={cn(LINE, 'right-0', lineOf(banded(band?.from ?? 0)))} />
                  <span
                    className={cn(
                      'absolute top-1/2 left-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full',
                      band?.from === i
                        ? cn('size-4', BANDS[band.status].dot)
                        : cn(
                            'border-2 border-muted-foreground bg-card',
                            !released && 'border-dashed',
                          ),
                    )}
                  />
                </div>
                {i === 0 && start && <p className="text-xs text-muted-foreground">{start}</p>}
                {band?.from === i && (
                  <p className="text-xs font-semibold">
                    {band.status === 'planned'
                      ? t('Plan: supported from {version}', { version: band.version })
                      : t('Supported from {version}', { version: band.version })}
                  </p>
                )}
                <Marks marks={marks} version={version.name} />
                {todayAfter === i && (
                  <Today
                    // The last one ends at the edge of the card, so the mark stays inside it.
                    className={
                      i === stops.length - 1
                        ? 'right-0 items-end'
                        : 'right-0 translate-x-1/2 items-center'
                    }
                  />
                )}
                {todayAfter === -1 && i === 0 && <Today className="left-0 items-start" />}
              </li>
            );
          })}
        </ol>
      </div>
    </Card>
  );
}

function Marks({ marks, version }: { marks: TimelineMark[]; version: string }) {
  const t = useT();
  if (marks.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-col items-center gap-1.5">
      {marks.map((mark) => (
        <li key={mark.no} className="flex items-center gap-2 text-[13px]">
          <span
            className={cn(
              'inline-flex size-5 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
              mark.newest ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground',
            )}
          >
            {mark.no}
          </span>
          <span className={cn(mark.newest && 'font-semibold')}>
            {appSupportWordText(mark.words, version, t)} {formatShortDate(mark.at)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Today({ className }: { className: string }) {
  const t = useT();
  return (
    <span className={cn('absolute -top-6 flex h-24 flex-col', className)}>
      <span className="rounded-md bg-foreground px-2 py-0.5 text-xs font-semibold text-background">
        {t('Today')}
      </span>
      <span aria-hidden className="w-0.5 flex-1 bg-foreground" />
    </span>
  );
}
