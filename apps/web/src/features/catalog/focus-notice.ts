/**
 * `ref` of a notice that answers a refused save: the button that had the focus was disabled while
 * saving, so the focus goes to the answer, which also scrolls it into view in a long dialog.
 */
export const focusNotice = (node: HTMLElement | null) => node?.focus();

/** For a notice with `focusNotice`: reachable by script only, and without a frame of its own. */
export const NOTICE_FOCUS = { ref: focusNotice, tabIndex: -1 } as const;
