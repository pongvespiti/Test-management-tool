import { readFromHistory, saveInHistory } from '@/lib/history-place';

/**
 * Where the person was in the table of Compare before a link led away, kept in the entry of the
 * browser history (as `matrix-place.ts` does): Back returns there, the menu starts at the top.
 */
export interface ComparePlace {
  /** Key of the row with the link. */
  row: string;
  /** Address of the link: a row also has links to runs. */
  link: string;
  /** From the top of the box to the row. Heights above it are not known when the page opens again. */
  offset: number;
  /** Ids of the classes with all their runs shown. */
  opened: number[];
}

const KEY = 'tmtComparePlace';

export function saveComparePlace(place: ComparePlace): void {
  saveInHistory(KEY, place);
}

export function readComparePlace(): ComparePlace | null {
  const place = readFromHistory(KEY) as Partial<Record<keyof ComparePlace, unknown>> | undefined;
  return typeof place?.row === 'string' &&
    typeof place.link === 'string' &&
    Number.isFinite(place.offset) &&
    Array.isArray(place.opened)
    ? (place as ComparePlace)
    : null;
}
