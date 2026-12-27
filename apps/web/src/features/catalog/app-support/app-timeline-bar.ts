/** The colour bar of the timeline: which versions stand under which colour, and where today is. */
import type { AppTimeline } from './app-timeline-model';

export interface TimelineSegment {
  /** Index of its first version. */
  from: number;
  /** How many versions it covers. */
  span: number;
  look: 'none' | 'planned' | 'supported';
}

/** From left to right, without a hole: what is not supported, then the plan or the support. */
export function barSegments({
  stops,
  band,
}: Pick<AppTimeline, 'stops' | 'band'>): TimelineSegment[] {
  if (!band) return [{ from: 0, span: stops.length, look: 'none' }];
  const rest: TimelineSegment = {
    from: band.from,
    span: stops.length - band.from,
    look: band.status,
  };
  return band.from === 0 ? [rest] : [{ from: 0, span: band.from, look: 'none' }, rest];
}

/** True when today stands between two colours, so that its line cuts through no words of the bar. */
export const todayBetweenColours = ({ band, todayAfter }: AppTimeline): boolean =>
  band !== null && band.from > 0 && todayAfter === band.from - 1;
