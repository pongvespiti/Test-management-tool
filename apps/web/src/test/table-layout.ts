import { jest } from '@jest/globals';

const isBox = (el: Element) => el.getAttribute('data-slot') === 'table-container';
const columns = (el: Element) => el.querySelectorAll('thead th').length;

/**
 * Gives tables a layout in jsdom, which has none: every column `columnWidth` px wide, inside a
 * scrolling box of `boxWidth` px. Undone by `jest.restoreAllMocks()`.
 */
export function mockTableLayout(boxWidth: number, columnWidth: number) {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockImplementation(function (this: Element) {
    return isBox(this) ? boxWidth : 0;
  });
  jest.spyOn(Element.prototype, 'scrollWidth', 'get').mockImplementation(function (this: Element) {
    return isBox(this) ? Math.max(boxWidth, columns(this) * columnWidth) : 0;
  });
  jest.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
    this: Element,
  ) {
    if (isBox(this)) return new DOMRect(0, 0, boxWidth, 100);
    if (this.tagName !== 'TH') return new DOMRect(0, 0, 0, 0);
    const cell = this as HTMLTableCellElement;
    const style = cell.style;
    // A pinned header stands where it is held; the others at their place in the row.
    const x = style.left
      ? parseFloat(style.left)
      : style.right
        ? boxWidth - parseFloat(style.right) - columnWidth
        : cell.cellIndex * columnWidth;
    return new DOMRect(x, 0, columnWidth, 40);
  });
}
