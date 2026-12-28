import { useEffect, useRef, type FocusEvent } from 'react';

/**
 * Keeps the focus in the unit box while its buttons come and go. On the page itself the next key
 * would record a result. `change` differs whenever the box shows other buttons.
 */
export function useBoxFocus(change: string) {
  const ref = useRef<HTMLDivElement>(null);
  const hadFocus = useRef(false);
  const focus = () =>
    ref.current?.closest<HTMLElement>('[data-unit-box]')?.focus({ preventScroll: true });
  useEffect(() => {
    // The button that had the focus is gone with the old state.
    if (hadFocus.current && document.activeElement === document.body) focus();
  }, [change]);
  return {
    focus,
    /** After a dialog of the box closed, which gives the focus back to a button that may be gone. */
    focusAfterDialog: () => void setTimeout(focus),
    props: {
      ref,
      onFocus: () => {
        hadFocus.current = true;
      },
      onBlur: ({ relatedTarget }: FocusEvent) => {
        // A dialog of the box is still the box; anything else on the page is not.
        const left =
          relatedTarget !== null &&
          !relatedTarget.closest('[data-unit-box], [role="dialog"], [role="alertdialog"]');
        if (left) hadFocus.current = false;
      },
    },
  };
}
