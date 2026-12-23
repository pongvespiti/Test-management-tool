/** The first table row a person sees under the header, and where it stood. */
export interface RowAnchor {
  row: HTMLTableRowElement;
  rowTop: number;
  headTop: number;
  headBottom: number;
}

/** Remembers the first row in view before a change that moves the rows of `table`. */
export function captureRow(table: HTMLTableElement): RowAnchor | null {
  const head = table.tHead?.getBoundingClientRect();
  if (!head) return null;
  const rows = [...(table.tBodies[0]?.rows ?? [])];
  const row = rows.find((r) => r.getBoundingClientRect().bottom > head.bottom + 1);
  if (!row) return null;
  return {
    row,
    rowTop: row.getBoundingClientRect().top,
    headTop: head.top,
    headBottom: head.bottom,
  };
}

const moved = (delta: number) => Math.abs(delta) >= 1;

function scrollPage(delta: number) {
  if (moved(delta)) window.scrollBy({ top: delta, behavior: 'instant' });
}

/**
 * Scrolls that row back to where it stood: the page while the header sticks to the page, or the
 * table's box when it scrolls by itself (`useStickyHead`). Without a scroll it changes nothing.
 */
export function restoreRow(table: HTMLTableElement, anchor: RowAnchor) {
  const box = table.parentElement;
  const head = table.tHead;
  if (!box || !head || !anchor.row.isConnected) return;
  if (getComputedStyle(box).overflowY === 'visible') {
    scrollPage(anchor.row.getBoundingClientRect().top - anchor.rowTop);
    return;
  }
  scrollPage(head.getBoundingClientRect().top - anchor.headTop);
  const below = anchor.row.getBoundingClientRect().top - head.getBoundingClientRect().bottom;
  const delta = below - (anchor.rowTop - anchor.headBottom);
  if (moved(delta)) box.scrollTop += delta;
}

/**
 * For a table that outgrows its box. The browser remembers how far the box was scrolled sideways
 * before it fitted: with that offset the table would jump away from the pointer.
 */
export function scrollToFirstColumn(table: HTMLTableElement) {
  const box = table.parentElement;
  if (box) box.scrollLeft = 0;
}
