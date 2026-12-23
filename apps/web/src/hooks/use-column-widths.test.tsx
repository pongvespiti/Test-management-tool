import { beforeEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import { useColumnWidths } from './use-column-widths';

describe('useColumnWidths', () => {
  beforeEach(() => window.localStorage.clear());

  it('remembers the widths under its key and puts one or all back to automatic', () => {
    const first = renderHook(() => useColumnWidths('k'));
    expect(first.result.current).toMatchObject({ widths: {}, changed: false });
    act(() => first.result.current.setWidth('title', 300));
    act(() => first.result.current.setWidth('field:mode', 120));
    first.unmount();

    const second = renderHook(() => useColumnWidths('k'));
    expect(second.result.current.widths).toEqual({ title: 300, 'field:mode': 120 });
    act(() => second.result.current.setWidth('title', null));
    expect(second.result.current).toMatchObject({ widths: { 'field:mode': 120 }, changed: true });
    act(() => second.result.current.reset());
    expect(second.result.current.changed).toBe(false);
    expect(window.localStorage.getItem('k')).toBeNull();
  });

  it.each(['{not json', '[300]', '"300"', 'null', '{"title":"wide","id":-5,"owner":null}'])(
    'ignores the broken saved value %s',
    (saved) => {
      window.localStorage.setItem('k', saved);
      const { result } = renderHook(() => useColumnWidths('k'));
      expect(result.current).toMatchObject({ widths: {}, changed: false });
    },
  );
});
