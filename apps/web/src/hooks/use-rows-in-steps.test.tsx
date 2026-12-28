import { describe, expect, it } from '@jest/globals';
import { render } from '@testing-library/react';
import { FIRST_ROWS, useRowsInSteps } from './use-rows-in-steps';

const list = (n: number) => Array.from({ length: n }, (_, i) => i);

/** The numbers of rows a list was drawn with, in order. */
function drawn(first: readonly number[], next: readonly number[]) {
  const seen: number[] = [];
  function Probe({ rows }: { rows: readonly number[] }) {
    seen.push(useRowsInSteps(rows).length);
    return null;
  }
  const { rerender } = render(<Probe rows={first} />);
  const start = [...seen];
  seen.length = 0;
  rerender(<Probe rows={next} />);
  return { start, after: seen };
}

describe('useRowsInSteps', () => {
  it('draws a list that opens at once, so that Back finds its place again', () => {
    expect(new Set(drawn(list(300), list(300)).start)).toEqual(new Set([300]));
  });

  it('draws what fills the screen first when many rows come back, then the rest', () => {
    const { after } = drawn(list(5), list(300));
    expect(after[0]).toBe(FIRST_ROWS);
    expect(after.at(-1)).toBe(300);
  });

  it('never draws fewer rows than there were, or the page would jump', () => {
    const { after } = drawn(list(200), list(300));
    expect(after[0]).toBe(200);
    expect(after.at(-1)).toBe(300);
  });

  it('draws a shorter list at once', () => {
    expect(new Set(drawn(list(300), list(40)).after)).toEqual(new Set([40]));
  });
});
