import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { captureRow, restoreRow } from './keep-row-in-view';

/** A header of 40 px and rows of `heights`, whose first row stands at `top` in the window. */
function layout(table: HTMLTableElement, headTop: number, top: number, heights: number[]) {
  table.tHead!.getBoundingClientRect = () => new DOMRect(0, headTop, 100, 40);
  let y = top;
  [...table.tBodies[0]!.rows].forEach((row, i) => {
    const at = y;
    row.getBoundingClientRect = () => new DOMRect(0, at, 100, heights[i]);
    y += heights[i]!;
  });
}

describe('keeping a row in view', () => {
  let table: HTMLTableElement;
  const scrollBy = jest.fn();
  beforeEach(() => {
    document.body.innerHTML =
      '<div><table><thead><tr><th>A</th></tr></thead><tbody><tr></tr><tr></tr><tr></tr></tbody></table></div>';
    table = document.querySelector('table')!;
    window.scrollBy = scrollBy as unknown as typeof window.scrollBy;
  });
  afterEach(() => {
    scrollBy.mockReset();
  });

  it('takes the first row under the header and scrolls the page by what it moved', () => {
    layout(table, 60, 20, [50, 100, 100]);
    const anchor = captureRow(table)!;
    expect(anchor.row).toBe(table.tBodies[0]!.rows[1]);
    table.parentElement!.style.overflowY = 'visible';
    layout(table, 60, 20, [80, 100, 100]);
    restoreRow(table, anchor);
    expect(scrollBy).toHaveBeenCalledWith({ top: 30, behavior: 'instant' });
  });

  it('scrolls the box of the table when that one scrolls', () => {
    layout(table, 60, 20, [50, 100, 100]);
    const anchor = captureRow(table)!;
    const box = table.parentElement!;
    box.style.overflowY = 'auto';
    // The page can only bring the header to 100; the row belongs 30 px above its bottom.
    layout(table, 100, 140, [50, 100, 100]);
    restoreRow(table, anchor);
    expect(scrollBy).toHaveBeenCalledWith({ top: 40, behavior: 'instant' });
    expect(box.scrollTop).toBe(80);
  });

  it('leaves everything alone when nothing moved', () => {
    layout(table, 60, 100, [50, 50, 50]);
    restoreRow(table, captureRow(table)!);
    expect(scrollBy).not.toHaveBeenCalled();
  });
});
