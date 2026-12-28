import { readDifferences, type CatalogIds, type RunDTO, type RunUnitTest } from '@tmt/shared';
import type { TFunction } from '@/lib/i18n';

/** What decides whether Develop or Final is asked of a Final set. */
export const testOf = (run: Pick<RunDTO, 'testedDate' | 'counts'>): RunUnitTest => ({
  testedOn: run.testedDate,
  hasResults: Object.entries(run.counts).some(([status, n]) => status !== 'untested' && n > 0),
});

/** The read IDs that are not in `now`, before and after; for "Read as EE-3301, approved as EE-3310". */
export function movedIds(read: CatalogIds, now: CatalogIds, t: TFunction) {
  const places = readDifferences(read, now);
  return {
    before: places.map((place) => read[place]).join(', '),
    after: places.map((place) => now[place] || t('Not recorded|catalog')).join(', '),
  };
}
