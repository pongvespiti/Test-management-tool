import { beforeEach, describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import { useStoredChoice } from './use-stored-choice';

const VALUES = ['topic', 'none'] as const;

describe('useStoredChoice', () => {
  beforeEach(() => window.localStorage.clear());

  it('starts with the fallback', () => {
    const { result } = renderHook(() => useStoredChoice('k', VALUES, 'topic'));
    expect(result.current[0]).toBe('topic');
  });

  it('remembers a choice and restores it on the next mount', () => {
    const first = renderHook(() => useStoredChoice('k', VALUES, 'topic'));
    act(() => first.result.current[1]('none'));
    expect(first.result.current[0]).toBe('none');
    first.unmount();
    const second = renderHook(() => useStoredChoice('k', VALUES, 'topic'));
    expect(second.result.current[0]).toBe('none');
  });

  it('forgets the stored value when the fallback is chosen again', () => {
    const { result } = renderHook(() => useStoredChoice('k', VALUES, 'topic'));
    act(() => result.current[1]('none'));
    act(() => result.current[1]('topic'));
    expect(window.localStorage.getItem('k')).toBeNull();
  });

  it('ignores a stored value that is not allowed', () => {
    window.localStorage.setItem('k', 'by-moon');
    const { result } = renderHook(() => useStoredChoice('k', VALUES, 'topic'));
    expect(result.current[0]).toBe('topic');
  });
});
