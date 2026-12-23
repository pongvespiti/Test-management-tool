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

  it('leaves the scrollbars clear', () => {
    render(
      <ScrollEdges>
        <div data-scroll>wide</div>
      </ScrollEdges>,
    );
    const scroller = screen.getByText('wide');
    const sizes = {
      scrollWidth: 500,
      offsetWidth: 215,
      clientWidth: 200,
      offsetHeight: 116,
      clientHeight: 100,
      clientTop: 1,
    };
    for (const [name, value] of Object.entries(sizes))
      Object.defineProperty(scroller, name, { value, configurable: true });
    act(() => {
      scroller.dispatchEvent(new Event('scroll'));
    });
    expect(screen.getByTestId('scroll-fade-right')).toHaveStyle({ right: '15px', bottom: '15px' });
    expect(screen.getByTestId('scroll-fade-left')).toHaveStyle({ left: '0px', bottom: '15px' });
  });

  it('shades an edge like a pinned column of the prototype, in the theme colour', () => {
    render(
      <ScrollEdges>
        <div data-scroll>wide</div>
      </ScrollEdges>,
    );
    const shadow = screen.getByTestId('scroll-fade-right').firstElementChild!;
    expect(shadow.className).toContain('shadow-[-6px_0_8px_-5px_color-mix(');
    expect(shadow.className).toContain('var(--foreground)');
  });
});
