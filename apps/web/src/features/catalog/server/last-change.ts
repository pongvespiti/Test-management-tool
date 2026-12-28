/** The foot of the tab Server features: the newest change, and how many there are. */
import {
  catalogHistoryOfView,
  groupCatalogHistory,
  serverHistoryLines,
  type CatalogHistoryEntryDTO,
  type UserRef,
} from '@tmt/shared';
import { historyChangeCount } from '../history-views';

export interface LastServerChange {
  /** One, unless a save through the API changed several. */
  featureNames: string[];
  sizes: number[];
  user: UserRef | null;
  at: string;
  /** Changes of all server values, as the view of the History tab counts them. */
  count: number;
}

/** `entries`: the history of one model, newest first. Null when no value was ever changed. */
export function lastServerChange(
  entries: readonly CatalogHistoryEntryDTO[],
): LastServerChange | null {
  const rows = catalogHistoryOfView(entries, 'server');
  const [newest] = groupCatalogHistory(rows);
  if (!newest) return null;
  const lines = serverHistoryLines(newest.entries);
  return {
    featureNames: [...new Set(lines.map((l) => l.featureName))],
    sizes: [...new Set(lines.flatMap((l) => l.sizes))].toSorted((a, b) => a - b),
    user: newest.user,
    at: newest.at,
    count: historyChangeCount(rows),
  };
}
