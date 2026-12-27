import { useEffect } from 'react';

/** Whether a form of the dialog holds typed work, and whether it is being saved. */
export interface TypedWork {
  changed: boolean;
  saving: boolean;
}
export const NO_WORK: TypedWork = { changed: false, saving: false };

/**
 * Tells the dialog around a form about its typed work, so that one close guard covers all forms.
 * `report` must stay the same function (a state setter).
 */
export function useTypedWork(
  report: (work: TypedWork) => void,
  { changed, saving }: TypedWork,
): void {
  useEffect(() => report({ changed, saving }), [report, changed, saving]);
  useEffect(() => () => report(NO_WORK), [report]);
}
