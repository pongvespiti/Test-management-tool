# Case list layout A, column widths, and Back asks first

Approved by the owner on 2026-12-23. Picture: `docs/mockups/approved-queue/case-list-fields/`
(`case-list-a-*`). B and "now" are kept only for comparison.

## 1. Layout A (custom fields under the title)

Only when the field columns do not fit (`useFieldsFit`); with room they stay columns.

- Everything starts at the top of the row: tick box, ID, priority dot, title, status, owner, updated.
- Fields start at the left edge of the title and run to the right edge of the row, in two columns,
  one line per field, cut with an ellipsis (full text in the tooltip and the detail panel).
- The title gets the room: at most two lines; Type shows as a chip beside the tags and only when it
  is not Normal; Owner shows the avatar only (name in the tooltip and for screen readers).
- Column order here: ID, priority, title, status, owner, updated. Sorting and headings stay. A
  column hidden in View stays hidden, the type chip too.
- The two rows of a case keep one highlight, one click target and one Tab stop.
- The View menu does not offer to pin a field that has no column of its own at that moment.

## 2. Column widths (Test cases, from `lg`)

- Every heading has a handle at its right edge: drag; Left/Right, Home/End with the keyboard;
  double click puts that column back to automatic. The handle never sorts the column.
- The edge follows the pointer and the other columns do not jump. The table always fills its box;
  when it becomes wider, it scrolls inside its box and the pinned columns stay (`usePinnedCells`).
- A title the person has given a width shows in full, without a line limit. Owner shows the name
  again when its own width has room for it.
- Kept per browser for all suites (`tmt:casesColumnWidths`), both layouts share them. "Reset to
  default" in View clears them too. A broken or out-of-range stored value is ignored or clamped.
- The fit of the fields is decided again when the drag ends, not during it.

## 3. Suite and section box

A handle between the box and the list: drag, keyboard, double click for the default. Kept per
browser. Limits leave the list usable, also with the detail panel open. Long section names use the
new room. Folding the box works as before and keeps the width. Reuse `PaneResizer`.

## 4. Back asks first (`useLeaveGuard`: spec of one model, of several models, Excel import)

- Browser Back while there is unsaved work opens the question; "stay" keeps everything, and Back
  asks again the next time. In the panel for several models "close without saving" closes the panel
  and stays on Function support, the same as X. Elsewhere it goes to the page before.
- The text must be true for each place: only the spec of one model is kept as a draft in the
  browser; the import keeps the choices but not the file; the panel for several models loses them.
- After saving, cancelling or closing, one Back leaves the page: no extra step remains in the
  history. A link confirmed in the dialog leaves no extra step either.
- Works with the filters in the address, React strict mode and the Next.js router.
- Known limit to check and record: a browser may skip the question when the person has not touched
  the page since it opened.

## 5. Technical decisions

- Back: use the Navigation API (`navigate` event, `traverse`, `cancelable`) if a check in the real
  app shows it works with the Next.js router; where a browser lacks it, today's behaviour stays.
  An extra history entry only if that check fails.
- Widths: with any width of the person's own, `table-layout: fixed`, an explicit width for every
  column and a trailing filler that takes spare room. Stored widths apply only from `lg`.
- `useFieldsFit` compares the sum of the widths (a real floor per field); its key holds the saved
  widths, never those of a running drag. `usePinnedCells` needs the same column order as the header.
- The resize handle is a sibling of the sort button in `SortableHead`, never inside it.
