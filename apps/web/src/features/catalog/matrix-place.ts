import { readFromHistory, saveInHistory } from '@/lib/history-place';
import { functionColumnId, MODEL_COLUMN } from './matrix-columns';

/**
 * Where the person was in Function support before a link led away. It is kept in the entry of the
 * browser history, so Back returns to the cell and the scroll position, while opening the page from
 * the menu starts at the top. A change of the filters drops it with the old entry state.
 */
export interface MatrixPlace {
  modelId: number;
  /** Id of the column (`matrix-columns.ts`). */
  columnId: string;
  top: number;
  left: number;
}

const KEY = 'tmtMatrixPlace';

export function saveMatrixPlace(place: MatrixPlace): void {
  saveInHistory(KEY, place);
}

export function readMatrixPlace(): MatrixPlace | null {
  const place = readFromHistory(KEY) as
    Partial<Record<keyof MatrixPlace | 'functionId', unknown>> | undefined;
  if (!place) return null;
  const { modelId, top, left } = place;
  const columnId = place.columnId ?? columnOfFunction(place.functionId);
  return typeof columnId === 'string' && [modelId, top, left].every((n) => Number.isFinite(n))
    ? ({ modelId, columnId, top, left } as MatrixPlace)
    : null;
}

/** An entry of before the server columns named a function by its number, and the model by 0. */
function columnOfFunction(functionId: unknown): string | null {
  if (typeof functionId !== 'number' || !Number.isFinite(functionId)) return null;
  return functionId === 0 ? MODEL_COLUMN : functionColumnId(functionId);
}
