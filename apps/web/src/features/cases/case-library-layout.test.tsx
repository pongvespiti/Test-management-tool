import { afterEach, beforeEach, describe, expect, it, jest } from '@jest/globals';
import { fireEvent, screen } from '@testing-library/react';
import { renderWithProviders } from '@/test/render';
import { CaseLibraryLayout, panelLimits } from './case-library-layout';

const KEY = 'tmt:casesSectionsWidth';
const NAME = 'Resize the suite and section box';
const handle = () => screen.getByRole('separator', { name: NAME });
const shownWidth = () =>
  handle().closest<HTMLElement>('.grid')!.style.getPropertyValue('--sections-width');

/** An area `width` px wide that reports its size when observed. */
function measuredArea(width: number) {
  jest.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(width);
  globalThis.ResizeObserver = class {
    constructor(private readonly callback: () => void) {}
    observe() {
      this.callback();
    }
    unobserve() {}
    disconnect() {}
  } as never;
}

const layout = ({ open = true, detail = false } = {}) => (
  <CaseLibraryLayout panel={open && <p>Box</p>} detail={detail && <p>Case</p>}>
    <p>List</p>
  </CaseLibraryLayout>
);

describe('panelLimits', () => {
  it('leaves the list its room, more so beside the detail panel', () => {
    expect(panelLimits(1300, false).max).toBe(480);
    expect(panelLimits(900, false).max).toBe(324);
    expect(panelLimits(1380, true).max).toBe(328);
  });

  it('always allows the default width, and all of it before the area is measured', () => {
    expect(panelLimits(700, false).max).toBe(280);
    expect(panelLimits(1200, true).max).toBe(280);
    expect(panelLimits(0, true).max).toBe(480);
  });
});

describe('CaseLibraryLayout', () => {
  const observer = globalThis.ResizeObserver;
  beforeEach(() => {
    window.localStorage.clear();
    measuredArea(1300);
  });
  afterEach(() => {
    jest.restoreAllMocks();
    globalThis.ResizeObserver = observer;
    window.localStorage.clear();
  });

  it('resizes the box with the keyboard, remembers it and resets on a double click', () => {
    renderWithProviders(layout());
    expect(shownWidth()).toBe('280px');
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(shownWidth()).toBe('296px');
    expect(window.localStorage.getItem(KEY)).toBe('296');
    fireEvent.keyDown(handle(), { key: 'Home' });
    expect(shownWidth()).toBe('220px');
    fireEvent.doubleClick(handle());
    expect(shownWidth()).toBe('280px');
    expect(window.localStorage.getItem(KEY)).toBeNull();
  });

  it('keeps the width while the box is folded, which has no handle', () => {
    window.localStorage.setItem(KEY, '400');
    const { rerender } = renderWithProviders(layout());
    expect(shownWidth()).toBe('400px');
    rerender(layout({ open: false }));
    expect(screen.queryByRole('separator')).not.toBeInTheDocument();
    rerender(layout());
    expect(shownWidth()).toBe('400px');
  });

  it('narrows a wide box only while the detail panel needs the room', () => {
    measuredArea(1380);
    window.localStorage.setItem(KEY, '460');
    const { rerender } = renderWithProviders(layout({ detail: true }));
    expect(shownWidth()).toBe('328px');
    expect(handle()).toHaveAttribute('aria-valuemax', '328');
    // Already as wide as it goes: the key changes nothing, the chosen width stays.
    fireEvent.keyDown(handle(), { key: 'ArrowRight' });
    expect(window.localStorage.getItem(KEY)).toBe('460');
    rerender(layout());
    expect(shownWidth()).toBe('460px');
  });

  it.each(['abc', '-5', '0'])('ignores the broken stored width %s', (stored) => {
    window.localStorage.setItem(KEY, stored);
    renderWithProviders(layout());
    expect(shownWidth()).toBe('280px');
  });

  it('clamps a stored width out of range', () => {
    window.localStorage.setItem(KEY, '9000');
    renderWithProviders(layout());
    expect(shownWidth()).toBe('480px');
  });
});
