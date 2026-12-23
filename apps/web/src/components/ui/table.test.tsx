import { afterEach, describe, expect, it, jest } from '@jest/globals';
import { act, render, screen } from '@testing-library/react';
import { Table, TableBody, TableCell, TableRow } from './table';

describe('Table', () => {
  it('fades the right edge while columns are hidden behind it, and the left one once scrolled', () => {
    render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>wide cell</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    const scroller = document.querySelector<HTMLElement>('[data-slot=table-container]')!;
    Object.defineProperty(scroller, 'scrollWidth', { value: 900, configurable: true });
    Object.defineProperty(scroller, 'clientWidth', { value: 400, configurable: true });
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('scroll-fade-right')).toHaveClass('opacity-100');
    expect(screen.getByTestId('scroll-fade-left')).toHaveClass('opacity-0');
    Object.defineProperty(scroller, 'scrollLeft', { value: 500, configurable: true });
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('scroll-fade-right')).toHaveClass('opacity-0');
    expect(screen.getByTestId('scroll-fade-left')).toHaveClass('opacity-100');
  });

  it('shows no fade when the table fits', () => {
    render(
      <Table>
        <TableBody>
          <TableRow>
            <TableCell>narrow</TableCell>
          </TableRow>
        </TableBody>
      </Table>,
    );
    expect(screen.getByTestId('scroll-fade-right')).toHaveClass('opacity-0');
    expect(screen.getByTestId('scroll-fade-left')).toHaveClass('opacity-0');
  });
});

function renderTable(stickyHead: boolean, table = 500, box = 500) {
  jest.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.tagName === 'TABLE' ? table : box;
  });
  render(
    <Table stickyHead={stickyHead}>
      <TableBody>
        <TableRow>
          <TableCell>one</TableCell>
        </TableRow>
      </TableBody>
    </Table>,
  );
  return screen.getByRole('table').parentElement!;
}

describe('Table with a sticky header', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('lets the header stick to the page while the table fits', () => {
    const box = renderTable(true);
    expect(box).toHaveClass('lg:overflow-visible', 'lg:[&_thead]:top-[61px]');
  });

  it('scrolls in its own box, with the header at its top, when the table is wider', () => {
    const box = renderTable(true, 800, 500);
    expect(box).toHaveClass('lg:overflow-auto', 'lg:[&_thead]:top-0');
    expect(box).not.toHaveClass('lg:overflow-visible');
  });

  it('starts at the first column when it begins to scroll, whatever the box remembers', () => {
    // As in Chrome: the offset of an earlier sideways scroll is still there.
    const scrollLeft = jest.spyOn(Element.prototype, 'scrollLeft', 'set');
    const box = renderTable(true, 800, 500);
    expect(scrollLeft).toHaveBeenCalledWith(0);
    expect(box.scrollLeft).toBe(0);
  });

  it('is unchanged without it', () => {
    const box = renderTable(false, 800, 500);
    expect(box.className).not.toContain('thead');
  });
});
