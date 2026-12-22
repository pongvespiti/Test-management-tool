import { beforeEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import { usePinnedColumns } from './use-pinned-columns';

const DEFAULTS = ['id', 'actions'];

describe('usePinnedColumns', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts with the defaults and remembers changes under its key', () => {
    const first = renderHook(() => usePinnedColumns('k', DEFAULTS));
    expect(first.result.current).toMatchObject({ pinned: DEFAULTS, changed: false });
    act(() => first.result.current.toggle('title'));
    act(() => first.result.current.toggle('id'));
    first.unmount();
    const second = renderHook(() => usePinnedColumns('k', DEFAULTS));
    expect(second.result.current).toMatchObject({ pinned: ['actions', 'title'], changed: true });
    act(() => second.result.current.reset());
    expect(second.result.current.pinned).toEqual(DEFAULTS);
    expect(window.localStorage.getItem('k')).toBeNull();
  });

  it('keeps "nothing pinned" after a reload', () => {
    const first = renderHook(() => usePinnedColumns('k', ['id']));
    act(() => first.result.current.toggle('id'));
    first.unmount();
    const second = renderHook(() => usePinnedColumns('k', ['id']));
    expect(second.result.current.pinned).toEqual([]);
  });

  it('ignores a broken saved value', () => {
    window.localStorage.setItem('k', '{not json');
    const { result } = renderHook(() => usePinnedColumns('k', DEFAULTS));
    expect(result.current.pinned).toEqual(DEFAULTS);
  });
});
