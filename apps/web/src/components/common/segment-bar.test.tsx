import { describe, expect, it } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import { SegmentBar } from './segment-bar';

const keys = (root: HTMLElement) =>
  [...root.querySelectorAll('[data-segment]')].map((e) => e.getAttribute('data-segment'));

describe('SegmentBar', () => {
  it('draws the segments that have a value, then the rest', () => {
    render(
      <SegmentBar
        label="8 of 10"
        rest={2}
        segments={[
          { key: 'ok', value: 8, color: 'green' },
          { key: 'ng', value: 0, color: 'red' },
        ]}
      />,
    );
    const bar = screen.getByRole('img', { name: '8 of 10' });
    expect(keys(bar)).toEqual(['ok', 'rest']);
  });

  it('has no rest when everything is done, and an empty track when there is nothing', () => {
    const { container, rerender } = render(
      <SegmentBar segments={[{ key: 'ok', value: 3, color: 'green' }]} />,
    );
    expect(keys(container)).toEqual(['ok']);
    rerender(<SegmentBar segments={[]} />);
    expect(keys(container)).toEqual(['rest']);
  });
});
