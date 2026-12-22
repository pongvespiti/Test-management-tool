/**
 * Where the person was in Function support before a link led away. It is kept in the entry of the
 * browser history, so Back returns to the cell and the scroll position, while opening the page from
 * the menu starts at the top. A change of the filters drops it with the old entry state.
 */
export interface MatrixPlace {
  modelId: number;
  /** 0 = the model column. */
  functionId: number;
  top: number;
  left: number;
}

const KEY = 'tmtMatrixPlace';

const stateOf = (): Record<string, unknown> =>
  (window.history.state as Record<string, unknown> | null) ?? {};

export function saveMatrixPlace(place: MatrixPlace): void {
  window.history.replaceState({ ...stateOf(), [KEY]: place }, '');
}

export function readMatrixPlace(): MatrixPlace | null {
  const place = stateOf()[KEY] as Partial<Record<keyof MatrixPlace, unknown>> | undefined;
  if (!place) return null;
  const { modelId, functionId, top, left } = place;
  return [modelId, functionId, top, left].every((n) => Number.isFinite(n))
    ? (place as MatrixPlace)
    : null;
}
