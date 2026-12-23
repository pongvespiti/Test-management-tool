/**
 * Something kept in the entry of the browser history, beside what Next.js keeps there: Back finds it
 * again, and a page opened from the menu does not have it.
 */
const stateOf = (): Record<string, unknown> =>
  (window.history.state as Record<string, unknown> | null) ?? {};

export function saveInHistory(key: string, value: unknown): void {
  window.history.replaceState({ ...stateOf(), [key]: value }, '');
}

/** Undefined = nothing kept; the caller checks the shape. */
export const readFromHistory = (key: string): unknown => stateOf()[key];
