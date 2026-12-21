import { describe, expect, it } from '@jest/globals';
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
