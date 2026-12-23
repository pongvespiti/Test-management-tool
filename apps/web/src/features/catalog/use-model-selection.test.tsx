import { describe, expect, it } from '@jest/globals';
import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { AuthContext } from '@/providers/auth-provider';
import { makeAuth, makeUser } from '@/test/render';
import { compareMatrix } from './compare/compare-units-fixtures';
import { useModelSelection } from './use-model-selection';

const { models } = compareMatrix;
const stored = () =>
  Object.fromEntries(
    Object.entries(window.sessionStorage).filter(([key]) => key.startsWith('tmt')),
  );

/** The hook of one open page, while the person who is signed in changes. */
function open(userId: number) {
  let id: number | null = userId;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AuthContext.Provider value={makeAuth({ user: id === null ? null : makeUser({ id }) })}>
      {children}
    </AuthContext.Provider>
  );
  const view = renderHook(() => useModelSelection(models, models), { wrapper });
  return {
    ticked: () => [...view.result.current.ids],
    toggle: (modelId: number) => act(() => view.result.current.toggle(modelId, true)),
    signIn: (next: number | null) => {
      id = next;
      view.rerender();
    },
  };
}

describe('ticked models of Function support', () => {
  it('stay with the person who ticked them when somebody else signs in on the open page', () => {
    const page = open(1);
    page.toggle(7);
    page.signIn(2);
    expect(page.ticked()).toEqual([]);
    page.toggle(8);
    expect(stored()).toEqual({ 'tmt:matrixSelection:1': '7', 'tmt:matrixSelection:2': '8' });
    page.signIn(1);
    expect(page.ticked()).toEqual([7]);
  });

  it('are neither shown nor kept while nobody is signed in', () => {
    const page = open(1);
    page.toggle(7);
    page.signIn(null);
    expect(page.ticked()).toEqual([]);
    expect(stored()).toEqual({ 'tmt:matrixSelection:1': '7' });
  });
});
