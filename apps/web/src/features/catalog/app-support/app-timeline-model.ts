/** Which versions the timeline of a model shows, and what stands on each. */
import {
  compareAppVersions,
  type AppSupportWords,
  type AppVersionDTO,
  type CatalogAppSupportDTO,
} from '@tmt/shared';
import type { PlanChange } from './app-plan-changes';

export interface TimelineMark {
  no: number;
  words: AppSupportWords;
  at: string;
  /** The last change that set a version. */
  newest: boolean;
}

export interface AppTimeline {
  stops: { version: AppVersionDTO; marks: TimelineMark[] }[];
  /** Index of the last released version of the run; -1 when none is released. */
  todayAfter: number;
  /** From which stop on the model is, or is planned to be, supported. */
  band: { from: number; status: 'planned' | 'supported'; version: string } | null;
}

/**
 * One run of versions, from the oldest to the newest of: those that the plan or the history names,
 * the two newest released ones and the lowest one not released. Retired versions do not count for
 * the last two and stand in the run only when named. Null = there is no version to show.
 */
export function appTimeline(
  versions: readonly AppVersionDTO[],
  support: CatalogAppSupportDTO | null,
  changes: readonly PlanChange[],
): AppTimeline | null {
  const sorted = versions.toSorted(compareAppVersions);
  const named = new Set(
    [
      support?.version?.id,
      ...changes.flatMap(({ entry }) => [
        entry.before?.appVersion?.id,
        entry.after?.appVersion?.id,
      ]),
    ].filter((id) => id !== undefined),
  );
  const offered = sorted.filter((v) => !v.retired);
  const ends = new Set([
    ...offered.filter((v) => v.releasedOn !== null).slice(-2),
    ...offered.filter((v) => v.releasedOn === null).slice(0, 1),
    ...sorted.filter((v) => named.has(v.id)),
  ]);
  if (ends.size === 0) return null;
  const places = sorted.flatMap((v, i) => (ends.has(v) ? [i] : []));
  const run = sorted
    .slice(places[0], places.at(-1)! + 1)
    .filter((v) => !v.retired || named.has(v.id));
  const newest = changes.find((c) => c.no !== null)?.no;
  const stops = run.map((version) => ({
    version,
    marks: changes
      .filter((c) => c.no !== null && c.entry.after?.appVersion?.id === version.id)
      .map((c) => ({ no: c.no!, words: c.words, at: c.entry.at, newest: c.no === newest }))
      .toReversed(),
  }));
  const from = run.findIndex((v) => v.id === support?.version?.id);
  return {
    stops,
    todayAfter: run.findLastIndex((v) => v.releasedOn !== null),
    band:
      from >= 0 && support && support.status !== 'not_planned'
        ? { from, status: support.status, version: run[from]!.name }
        : null,
  };
}
