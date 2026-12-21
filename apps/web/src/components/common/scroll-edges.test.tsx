import { describe, expect, it } from '@jest/globals';
import { act, render, screen } from '@testing-library/react';
import { ScrollEdges } from './scroll-edges';

describe('ScrollEdges', () => {
  it('shows no fade for a scroller that does not clip its content', () => {
    render(
      <ScrollEdges>
        <div data-scroll style={{ overflowX: 'visible' }}>
          wide
        </div>
      </ScrollEdges>,
    );
    const scroller = screen.getByText('wide');
    Object.defineProperty(scroller, 'scrollWidth', { value: 500, configurable: true });
    Object.defineProperty(scroller, 'clientWidth', { value: 200, configurable: true });
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('scroll-fade-right')).toHaveClass('opacity-0');
  });

  it('shows the right fade only when content is hidden on the right', () => {
    render(
      <ScrollEdges>
        <div data-scroll>wide</div>
      </ScrollEdges>,
    );
    const scroller = screen.getByText('wide');
    Object.defineProperty(scroller, 'scrollWidth', { value: 500, configurable: true });
    Object.defineProperty(scroller, 'clientWidth', { value: 200, configurable: true });
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('scroll-fade-right')).toHaveClass('opacity-100');
    expect(screen.getByTestId('scroll-fade-left')).toHaveClass('opacity-0');
    Object.defineProperty(scroller, 'scrollLeft', { value: 300, configurable: true });
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('scroll-fade-right')).toHaveClass('opacity-0');
    expect(screen.getByTestId('scroll-fade-left')).toHaveClass('opacity-100');
  });
});
