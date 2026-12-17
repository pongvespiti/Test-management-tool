import { describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import {
  clampSplit,
  percentFromDrag,
  percentFromKey,
  SPLIT_HANDLE_PX,
  splitBounds,
  useSplitPercent,
  type SplitLimits,
} from './use-split-percent';

const limits: SplitLimits = { min: 25, max: 60, default: 40, step: 5 };
const bounds = { min: 25, max: 60 };

describe('splitBounds', () => {
  it('uses the backend limits when the container is not measured', () => {
    expect(splitBounds(limits, 0, 480)).toEqual(bounds);
  });

  it('keeps the minimum width of the second pane', () => {
    // 1116 px wide: 1100 px for the panes; 620 px are left for the list = 56.36 %.
    const result = splitBounds(limits, 1100 + SPLIT_HANDLE_PX, 480);
    expect(result.min).toBe(25);
    expect(result.max).toBeCloseTo(56.36, 2);
  });

  it('does not narrow the range when there is plenty of room', () => {
    expect(splitBounds(limits, 3000, 480)).toEqual(bounds);
  });

  it('never goes below the backend minimum on a narrow container', () => {
    expect(splitBounds(limits, 500, 480)).toEqual({ min: 25, max: 25 });
  });
});

describe('clampSplit', () => {
  it('keeps a value inside the range', () => {
    expect(clampSplit(10, bounds)).toBe(25);
    expect(clampSplit(42, bounds)).toBe(42);
    expect(clampSplit(90, bounds)).toBe(60);
  });
});

describe('percentFromDrag', () => {
  it('turns pixels into percent of the shared width', () => {
    expect(percentFromDrag(40, 110, 1100)).toBeCloseTo(50);
    expect(percentFromDrag(40, -220, 1100)).toBeCloseTo(20);
  });

  it('stays where it was when the width is unknown', () => {
    expect(percentFromDrag(40, 100, 0)).toBe(40);
  });
});

describe('percentFromKey', () => {
  it('moves one step with the arrows and stops at the ends', () => {
    expect(percentFromKey('ArrowRight', 40, bounds, 5)).toBe(45);
    expect(percentFromKey('ArrowDown', 40, bounds, 5)).toBe(45);
    expect(percentFromKey('ArrowLeft', 40, bounds, 5)).toBe(35);
    expect(percentFromKey('ArrowUp', 40, bounds, 5)).toBe(35);
    expect(percentFromKey('ArrowRight', 58, bounds, 5)).toBe(60);
    expect(percentFromKey('ArrowLeft', 27, bounds, 5)).toBe(25);
  });

  it('starts from the rounded share after a drag', () => {
    expect(percentFromKey('ArrowRight', 40.4, bounds, 5)).toBe(45);
  });

  it('goes to the narrowest and widest list with Home and End', () => {
    expect(percentFromKey('Home', 40, bounds, 5)).toBe(25);
    expect(percentFromKey('End', 40, bounds, 5)).toBe(60);
  });

  it('ignores other keys', () => {
    expect(percentFromKey('a', 40, bounds, 5)).toBeNull();
  });
});

const setup = (props: { limits: SplitLimits | undefined; containerPx: number }) =>
  renderHook((p: typeof props) => useSplitPercent({ ...p, minSecondPx: 480 }), {
    initialProps: props,
  });

describe('useSplitPercent', () => {
  it('has no share until the limits arrive, then starts at the default', () => {
    const { result, rerender } = setup({ limits: undefined, containerPx: 0 });
    expect(result.current.percent).toBeNull();
    expect(result.current.bounds).toBeNull();
    rerender({ limits, containerPx: 0 });
    expect(result.current.percent).toBe(40);
    expect(result.current.step).toBe(5);
  });

  it('starts at the saved share, inside the limits, and ignores a refreshed copy once chosen', () => {
    const { result, rerender } = renderHook(
      (saved: number | null) =>
        useSplitPercent({ limits, saved, containerPx: 0, minSecondPx: 480 }),
      { initialProps: 55 as number | null },
    );
    expect(result.current.percent).toBe(55);
    rerender(99);
    expect(result.current.percent).toBe(60);
    act(() => result.current.setPercent(30));
    rerender(55);
    expect(result.current.percent).toBe(30);
  });

  it('uses the default when nothing is saved', () => {
    const { result } = renderHook(() =>
      useSplitPercent({ limits, saved: null, containerPx: 0, minSecondPx: 480 }),
    );
    expect(result.current.percent).toBe(40);
  });

  it('follows the chosen share and clamps it to the limits', () => {
    const { result } = setup({ limits, containerPx: 0 });
    act(() => result.current.setPercent(52.46));
    expect(result.current.percent).toBe(52.5);
    act(() => result.current.setPercent(99));
    expect(result.current.percent).toBe(60);
    act(() => result.current.setPercent(3));
    expect(result.current.percent).toBe(25);
  });

  it('pushes the divider back in a narrow window and restores the choice when it widens', () => {
    const { result, rerender } = setup({ limits, containerPx: 3000 });
    act(() => result.current.setPercent(55));
    expect(result.current.percent).toBe(55);
    rerender({ limits, containerPx: 900 + SPLIT_HANDLE_PX });
    expect(result.current.percent).toBeCloseTo(46.67, 2);
    expect(result.current.trackPx).toBe(900);
    rerender({ limits, containerPx: 3000 });
    expect(result.current.percent).toBe(55);
  });
});
