import { readFromHistory, saveInHistory } from '@/lib/history-place';

/**
 * Where the person was in the table of Compare before a link led away, kept in the entry of the
 * browser history (as `matrix-place.ts` does): Back returns there, the menu starts at the top.
 */
export interface ComparePlace {
  /** Key of the row with the link. */
  row: string;
  top: number;
}

const KEY = 'tmtComparePlace';

export function saveComparePlace(place: ComparePlace): void {
  saveInHistory(KEY, place);
}

export function readComparePlace(): ComparePlace | null {
  const place = readFromHistory(KEY) as Partial<Record<keyof ComparePlace, unknown>> | undefined;
  return typeof place?.row === 'string' && Number.isFinite(place.top)
    ? (place as ComparePlace)
    : null;
}
