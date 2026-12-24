/** The history of a model's app support, as the table, the timeline and the panel read it. */
import {
  appSupportHistoryWords,
  type AppSupportWords,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryValues,
} from '@tmt/shared';
import type { PillSupport } from './app-support-pill';

export interface PlanChange {
  entry: CatalogHistoryEntryDTO;
  words: AppSupportWords;
  /** Counted from the oldest change that set a version; null for one that set none. */
  no: number | null;
}

/** The app support changes among the whole history of one model, newest first. */
export function planChanges(entries: readonly CatalogHistoryEntryDTO[]): PlanChange[] {
  const words = appSupportHistoryWords(entries);
  let count = 0;
  return entries
    .filter((entry) => words.has(entry.id))
    .toSorted((a, b) => a.at.localeCompare(b.at) || a.id - b.id)
    .map((entry) => ({
      entry,
      words: words.get(entry.id)!,
      no: entry.after?.appVersion ? ++count : null,
    }))
    .toReversed();
}

/** One side of a history row for the pill; the version has the name of that time. */
export function historySupport(values: CatalogHistoryValues | null): PillSupport | null {
  if (!values?.status) return null;
  const { status, appVersion } = values;
  return { status, version: appVersion ? { name: appVersion.name, releasedOn: null } : null };
}
