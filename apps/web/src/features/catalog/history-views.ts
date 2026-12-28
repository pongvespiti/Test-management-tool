/** Quick views and numbers of the History tab: every number counts changes, not saves. */
import {
  CATALOG_HISTORY_VIEWS,
  catalogChangeCount,
  catalogHistoryOfView,
  groupCatalogHistory,
  serverHistoryLines,
  type CatalogHistoryEntryDTO,
  type CatalogHistoryView,
  type ServerHistoryLine,
} from '@tmt/shared';

const VIEWS: Record<CatalogHistoryView, { label: string }> = {
  all: { label: 'All' },
  sets: { label: 'SW/EEPROM' },
  app: { label: 'App support' },
  server: { label: 'Server features' },
  spec: { label: 'Spec' },
  market: { label: 'Market status' },
};

/** Changes among rows of any number of saves. */
export const historyChangeCount = (entries: readonly CatalogHistoryEntryDTO[]): number =>
  groupCatalogHistory(entries).reduce((sum, group) => sum + catalogChangeCount(group.entries), 0);

export interface HistoryViewCount {
  id: CatalogHistoryView;
  /** English text. */
  label: string;
  count: number;
}

/** All, and every other view that has a change. */
export function historyViewCounts(entries: readonly CatalogHistoryEntryDTO[]): HistoryViewCount[] {
  return CATALOG_HISTORY_VIEWS.map((id) => ({
    id,
    label: VIEWS[id].label,
    count: historyChangeCount(catalogHistoryOfView(entries, id)),
  })).filter(({ id, count }) => id === 'all' || count > 0);
}

/** One change as it is drawn: a row of the history, or the server rows that say the same. */
export interface HistoryLine {
  /** The first row of it. */
  entry: CatalogHistoryEntryDTO;
  server: ServerHistoryLine | null;
}

/** The changes of one saved operation, as many as `catalogChangeCount` counts. */
export const historyLines = (entries: readonly CatalogHistoryEntryDTO[]): HistoryLine[] => [
  ...entries
    .filter((e) => e.entityType !== 'server_value')
    .map((entry) => ({ entry, server: null })),
  ...serverHistoryLines(entries).map((server) => ({ entry: server.entries[0]!, server })),
];
