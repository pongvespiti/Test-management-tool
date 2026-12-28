/**
 * The unit box and its editor keep the shortcuts of the run page away: Enter or `n` there must not
 * record a result. While a save runs, its button is disabled and the focus may be nowhere.
 */
export function isInUnitBox(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.closest('[data-unit-box]')) return true;
  return (
    target === document.body &&
    document.querySelector('[data-unit-editor][aria-busy="true"]') !== null
  );
}
