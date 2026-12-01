import { beforeEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import { useHiddenColumns } from './use-hidden-columns';

describe('useHiddenColumns', () => {
  beforeEach(() => window.localStorage.clear());

  it('hides and shows columns and remembers them under its key', () => {
    const first = renderHook(() => useHiddenColumns('k'));
    expect([...first.result.current.hidden]).toEqual([]);
    act(() => first.result.current.toggle('a'));
    act(() => first.result.current.toggle('b'));
    act(() => first.result.current.toggle('a'));
    expect([...first.result.current.hidden]).toEqual(['b']);
    first.unmount();

    const second = renderHook(() => useHiddenColumns('k'));
    expect([...second.result.current.hidden]).toEqual(['b']);
    const other = renderHook(() => useHiddenColumns('other'));
    expect([...other.result.current.hidden]).toEqual([]);
    act(() => second.result.current.showAll());
    expect(window.localStorage.getItem('k')).toBeNull();
  });

  it('ignores a broken saved value', () => {
    window.localStorage.setItem('k', '{not json');
    const { result } = renderHook(() => useHiddenColumns('k'));
    expect([...result.current.hidden]).toEqual([]);
  });
});
